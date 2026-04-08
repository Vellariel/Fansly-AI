// Use require with any typing to avoid module resolution issues in certain TS tooling environments
declare const require: any
// while keeping runtime identical to other modules
// eslint-disable-next-line @typescript-eslint/no-var-requires
const nodeFs: any = require('fs')
const fsp: any = nodeFs.promises
// eslint-disable-next-line @typescript-eslint/no-var-requires
const path: any = require('path')
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { randomBytes }: any = require('crypto')
import type { MassMessageRule, MassMessageTable, MassMessageTableSummary, MassMessageSchedule, MassMessageTimeZone } from '../shared/apiTypes'

function nowIso(): string { return new Date().toISOString() }
function generateId(): string { return randomBytes(8).toString('hex') }
function clamp(value: string, max: number): string { return String(value || '').slice(0, Math.max(0, max)) }
function isHHmm(v: string): boolean { return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(v || '')) }

// Moscow timezone offset (UTC+3, no DST)
const MOSCOW_OFFSET_HOURS = 3

// Calculate next run time for a rule in Moscow timezone, return UTC ISO string or null
// Shows the next scheduled execution time (without TTL considerations)
function calculateNextRun(schedule: MassMessageSchedule, time: string): string | null {
  if (!isHHmm(time)) return null
  
  const [hours, minutes] = time.split(':').map(Number)
  if (isNaN(hours) || isNaN(minutes)) return null

  // Get current time in Moscow
  const nowUtc = new Date()
  const nowMoscow = new Date(nowUtc.getTime() + MOSCOW_OFFSET_HOURS * 3600000)
  
  // Create target time in Moscow timezone for today
  // Use UTC methods to avoid local timezone issues
  const target = new Date(Date.UTC(
    nowMoscow.getUTCFullYear(),
    nowMoscow.getUTCMonth(),
    nowMoscow.getUTCDate(),
    hours,
    minutes,
    0,
    0
  ))

  // Handle weekly schedule
  if (schedule.kind === 'weekly') {
    const dayMap: Record<string, number> = {
      Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6
    }
    const targetDayOfWeek = dayMap[schedule.day]
    if (typeof targetDayOfWeek !== 'number') return null

    const currentDayOfWeek = nowMoscow.getUTCDay()
    let daysUntilTarget = (targetDayOfWeek - currentDayOfWeek + 7) % 7

    // If same day but time has passed, schedule for next week
    if (daysUntilTarget === 0 && target.getTime() <= nowMoscow.getTime()) {
      daysUntilTarget = 7
    }

    target.setUTCDate(target.getUTCDate() + daysUntilTarget)
  }
  // Handle daily schedule
  else if (schedule.kind === 'daily') {
    // If time has passed today, schedule for tomorrow
    if (target.getTime() <= nowMoscow.getTime()) {
      target.setUTCDate(target.getUTCDate() + 1)
    }
  } else {
    return null
  }

  // Convert Moscow virtual time back to real UTC
  const targetUtc = new Date(target.getTime() - MOSCOW_OFFSET_HOURS * 3600000)
  return targetUtc.toISOString()
}

// Calculate earliest next run from all rules
function calculateTableNextRun(rules: MassMessageRule[]): string | null {
  if (!rules || rules.length === 0) return null
  
  let earliest: string | null = null
  
  for (const rule of rules) {
    const nextRun = calculateNextRun(rule.schedule, rule.time)
    if (nextRun) {
      if (!earliest || nextRun < earliest) {
        earliest = nextRun
      }
    }
  }
  
  return earliest
}
function validateSchedule(s: MassMessageSchedule): void {
  if (!s || typeof s !== 'object') throw new Error('INVALID_SCHEDULE')
  if ((s as any).kind === 'daily') return
  if ((s as any).kind === 'weekly') {
    const day = (s as any).day
    const ok = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'].includes(day)
    if (!ok) throw new Error('INVALID_SCHEDULE_DAY')
    return
  }
  throw new Error('INVALID_SCHEDULE_KIND')
}
function normalizeRule(input: MassMessageRule): MassMessageRule {
  validateSchedule(input.schedule)
  if (!isHHmm(input.time)) throw new Error('INVALID_TIME_FORMAT_HH_MM')
  const text = clamp(input.text || '', 999)
  const album = clamp(input.album || '', 30)
  // sanitize filenames: only basename, no slashes/backslashes
  const fileNames = Array.isArray(input.fileNames)
    ? input.fileNames
        .slice(0, 10)
        .map(v => {
          const raw = clamp(String(v || ''), 100)
          const parts = raw.split(/[/\\]/g)
          return parts[parts.length - 1]
        })
        .filter(Boolean)
    : []
  return { ...(input as any), id: input.id || generateId(), text, album, fileNames }
}
function normalizeTable(input: MassMessageTable): MassMessageTable {
  const id = input.id || generateId()
  const name = clamp(input.name || '', 30)
  const workerUid = String(input.workerUid || '')
  const includeFollowers = !!input.includeFollowers
  const excludeOfflineUsers = !!input.excludeOfflineUsers
  const includeLists = clamp(input.includeLists || '', 30)
  const excludeLists = clamp(input.excludeLists || '', 30)
  const timeZone: MassMessageTimeZone = (input.timeZone as any) === 'Europe/Moscow' ? 'Europe/Moscow' : 'Europe/Moscow'
  const rules = Array.isArray(input.rules) ? input.rules.map(r => normalizeRule(r)) : []
  const createdAt = input.createdAt || nowIso()
  const updatedAt = nowIso()
  const permissionsPreset = clamp(String(input.permissionsPreset || ''), 30)
  const autoCleanup = (input as any).autoCleanup !== undefined ? !!(input as any).autoCleanup : false
  return { id, name, workerUid, includeFollowers, excludeOfflineUsers, includeLists, excludeLists, timeZone, rules, createdAt, updatedAt, permissionsPreset, autoCleanup }
}

export class MassMessagesStore {
  private baseDir: string
  private tablesDir: string
  private indexPath: string
  private legacyPath: string
  private indexCache: Map<string, MassMessageTableSummary> | null = null
  
  constructor(baseDir: string) {
    this.baseDir = baseDir
    this.tablesDir = path.join(baseDir, 'mass-messages')
    this.indexPath = path.join(this.tablesDir, '_index.json')
    this.legacyPath = path.join(baseDir, 'mass-messages.json')
  }

  /**
   * Migrate legacy mass-messages.json to new structure
   * Called automatically on first access
   */
  private async migrateLegacyData(): Promise<void> {
    const legacyExists = await pathExists(this.legacyPath)
    if (!legacyExists) return

    try {
      const content = await fsp.readFile(this.legacyPath, 'utf8')
      const legacy = JSON.parse(content || '{"tables":[]}')
      
      if (legacy && Array.isArray(legacy.tables) && legacy.tables.length > 0) {
        console.log(`[MassMessagesStore] Migrating ${legacy.tables.length} tables from legacy format...`)
        
        // Ensure tables directory exists
        await ensureDir(this.tablesDir)
        
        // Migrate each table to individual file
        for (const table of legacy.tables) {
          const normalized = normalizeTable(table)
          await this.persistTable(normalized)
        }
        
        // Rebuild index
        await this.rebuildIndex()
        
        // Rename legacy file to backup
        const backupPath = this.legacyPath + '.migrated-backup'
        await fsp.rename(this.legacyPath, backupPath)
        console.log(`[MassMessagesStore] Migration complete. Legacy file backed up to: ${backupPath}`)
      } else {
        // Empty legacy file, just remove it
        await fsp.unlink(this.legacyPath).catch(() => {})
      }
    } catch (e) {
      console.error('[MassMessagesStore] Migration failed:', e)
      // Don't throw - allow app to continue with empty state
    }
  }

  /**
   * Load index cache from disk
   */
  private async loadIndex(): Promise<void> {
    // Try migration first
    await this.migrateLegacyData()
    
    // Ensure directory exists
    await ensureDir(this.tablesDir)
    
    // Load or create index
    const exists = await pathExists(this.indexPath)
    if (!exists) {
      this.indexCache = new Map()
      await this.persistIndex()
      return
    }
    
    try {
      const content = await fsp.readFile(this.indexPath, 'utf8')
      const indexData = JSON.parse(content || '[]')
      this.indexCache = new Map(
        Array.isArray(indexData) 
          ? indexData.map((item: any) => [item.id, item])
          : []
      )
    } catch (e) {
      console.error('[MassMessagesStore] Failed to load index, rebuilding:', e)
      await this.rebuildIndex()
    }
  }

  /**
   * Persist index to disk
   */
  private async persistIndex(): Promise<void> {
    if (!this.indexCache) return
    
    await ensureDir(this.tablesDir)
    const tmp = this.indexPath + '.tmp'
    const data = JSON.stringify(Array.from(this.indexCache.values()), null, 2)
    await fsp.writeFile(tmp, data, 'utf8')
    await fsp.rename(tmp, this.indexPath)
  }

  /**
   * Rebuild index from all table files on disk
   * Used for recovery if index gets corrupted
   */
  private async rebuildIndex(): Promise<void> {
    await ensureDir(this.tablesDir)
    this.indexCache = new Map()
    
    try {
      const files = await fsp.readdir(this.tablesDir)
      
      for (const file of files) {
        // Skip index file and other non-table files
        if (file === '_index.json' || !file.endsWith('.json')) continue
        
        try {
          const filePath = path.join(this.tablesDir, file)
          const content = await fsp.readFile(filePath, 'utf8')
          const table = JSON.parse(content) as MassMessageTable
          
          // Add to index
          const summary: MassMessageTableSummary = {
            id: table.id,
            name: table.name,
            workerUid: table.workerUid,
            timeZone: table.timeZone,
            rulesCount: (table.rules || []).length,
            updatedAt: table.updatedAt,
            nextRun: calculateTableNextRun(table.rules || [])
          }
          this.indexCache.set(table.id, summary)
        } catch (e) {
          console.error(`[MassMessagesStore] Failed to load table from ${file}:`, e)
        }
      }
      
      await this.persistIndex()
      console.log(`[MassMessagesStore] Rebuilt index with ${this.indexCache.size} tables`)
    } catch (e) {
      console.error('[MassMessagesStore] Failed to rebuild index:', e)
      this.indexCache = new Map()
    }
  }

  /**
   * Get file path for a table
   */
  private tablePath(id: string): string {
    // Sanitize ID to prevent path traversal
    const sanitized = id.replace(/[^a-zA-Z0-9_-]/g, '_')
    return path.join(this.tablesDir, `${sanitized}.json`)
  }

  /**
   * Persist a single table to disk
   */
  private async persistTable(table: MassMessageTable): Promise<void> {
    await ensureDir(this.tablesDir)
    const filePath = this.tablePath(table.id)
    const tmp = filePath + '.tmp'
    const data = JSON.stringify(table, null, 2)
    await fsp.writeFile(tmp, data, 'utf8')
    await fsp.rename(tmp, filePath)
  }

  /**
   * Update index entry for a table
   */
  private updateIndexEntry(table: MassMessageTable): void {
    if (!this.indexCache) return
    
    const summary: MassMessageTableSummary = {
      id: table.id,
      name: table.name,
      workerUid: table.workerUid,
      timeZone: table.timeZone,
      rulesCount: (table.rules || []).length,
      updatedAt: table.updatedAt,
      nextRun: calculateTableNextRun(table.rules || [])
    }
    this.indexCache.set(table.id, summary)
  }

  async listTables(): Promise<MassMessageTableSummary[]> {
    if (!this.indexCache) await this.loadIndex()
    
    // Return sorted by updatedAt descending (newest first)
    return Array.from(this.indexCache!.values()).sort((a, b) => {
      const dateA = new Date(a.updatedAt).getTime()
      const dateB = new Date(b.updatedAt).getTime()
      return dateB - dateA
    })
  }

  async getTable(id: string): Promise<MassMessageTable | null> {
    if (!this.indexCache) await this.loadIndex()
    
    // Check if table exists in index
    if (!this.indexCache!.has(id)) return null
    
    // Load table from disk
    const filePath = this.tablePath(id)
    const exists = await pathExists(filePath)
    if (!exists) {
      // Table in index but file missing - remove from index
      this.indexCache!.delete(id)
      await this.persistIndex()
      return null
    }
    
    try {
      const content = await fsp.readFile(filePath, 'utf8')
      const table = JSON.parse(content) as MassMessageTable
      return table
    } catch (e) {
      console.error(`[MassMessagesStore] Failed to read table ${id}:`, e)
      return null
    }
  }

  async createTable(input: Omit<MassMessageTable, 'id' | 'createdAt' | 'updatedAt'>): Promise<MassMessageTable> {
    if (!this.indexCache) await this.loadIndex()
    
    // Enforce unique name
    const normalizedName = clamp(input.name || '', 30)
    const existingWithSameName = Array.from(this.indexCache!.values()).find(
      t => t.name === normalizedName
    )
    if (existingWithSameName) throw new Error('NAME_NOT_UNIQUE')
    
    // Create new table
    // Ensure generated ID does not collide on filesystem level
    let newId = generateId()
    while (await pathExists(this.tablePath(newId))) {
      newId = generateId()
    }
    const normalized = normalizeTable({ 
      ...(input as any), 
      id: newId, 
      createdAt: nowIso(), 
      updatedAt: nowIso() 
    })
    
    // Persist to disk
    await this.persistTable(normalized)
    
    // Update index
    this.updateIndexEntry(normalized)
    await this.persistIndex()
    
    return normalized
  }

  async updateTable(id: string, patch: Partial<MassMessageTable>): Promise<MassMessageTable> {
    if (!this.indexCache) await this.loadIndex()
    
    // Load current table
    const current = await this.getTable(id)
    if (!current) throw new Error('TABLE_NOT_FOUND')
    
    // If changing name, enforce uniqueness
    if (patch.name !== undefined) {
      const newName = clamp(patch.name || '', 30)
      if (newName !== current.name) {
        const existingWithSameName = Array.from(this.indexCache!.values()).find(
          t => t.name === newName && t.id !== id
        )
        if (existingWithSameName) throw new Error('NAME_NOT_UNIQUE')
      }
    }
    
    // Merge and normalize
    const merged = normalizeTable({ 
      ...current, 
      ...patch, 
      id: current.id, 
      createdAt: current.createdAt 
    })
    
    // Persist to disk
    await this.persistTable(merged)
    
    // Update index
    this.updateIndexEntry(merged)
    await this.persistIndex()
    
    return merged
  }

  async deleteTable(id: string): Promise<void> {
    if (!this.indexCache) await this.loadIndex()
    
    // Remove from index
    this.indexCache!.delete(id)
    await this.persistIndex()
    
    // Delete file from disk
    const filePath = this.tablePath(id)
    const exists = await pathExists(filePath)
    if (exists) {
      await fsp.unlink(filePath)
    }
  }

  async importTable(payload: any): Promise<MassMessageTable> {
    if (!this.indexCache) await this.loadIndex()
    
    // Normalize imported data
    const norm = normalizeTable(payload as MassMessageTable)
    
    // Check if table with this ID already exists
    const existing = await this.getTable(norm.id)
    
    if (existing) {
      // Update existing table (preserve createdAt)
      // Check name uniqueness - name should be unique across ALL tables except this one
      const existingWithSameName = Array.from(this.indexCache!.values()).find(
        t => t.name === norm.name && t.id !== norm.id
      )
      if (existingWithSameName) throw new Error('NAME_NOT_UNIQUE')
      
      const merged = normalizeTable({ 
        ...norm, 
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: nowIso()
      })
      
      await this.persistTable(merged)
      this.updateIndexEntry(merged)
      await this.persistIndex()
      
      return merged
    } else {
      // Create new table with imported ID
      // Check name uniqueness - name should be unique across ALL tables
      const existingWithSameName = Array.from(this.indexCache!.values()).find(
        t => t.name === norm.name
      )
      if (existingWithSameName) throw new Error('NAME_NOT_UNIQUE')
      
      // Guard against filesystem ID collisions (different IDs that sanitize to same filename)
      const targetPath = this.tablePath(norm.id)
      if (await pathExists(targetPath)) throw new Error('ID_CONFLICT')
      
      await this.persistTable(norm)
      this.updateIndexEntry(norm)
      await this.persistIndex()
      
      return norm
    }
  }

  async exportTable(id: string): Promise<MassMessageTable> {
    const table = await this.getTable(id)
    if (!table) throw new Error('TABLE_NOT_FOUND')
    return table
  }
}

async function pathExists(p: string): Promise<boolean> {
  try { await fsp.access(p); return true } catch { return false }
}
async function ensureDir(dir: string): Promise<void> {
  await fsp.mkdir(dir, { recursive: true })
}


