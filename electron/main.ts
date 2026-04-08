import { app, BrowserWindow, ipcMain, shell, dialog } from 'electron'
import path from 'path'
import fs from 'fs-extra'
import { fork } from 'child_process'
import { z } from 'zod'

import { ensureEnvLoaded, readEnvValue, upsertEnvValue, deleteEnvKey } from '../shared/envStore'
import { GATEWAY_BASE_URL } from '../shared/config'
import { WorkersRegistry } from '../shared/workersStore'
import { mapGatewayError } from '../shared/errorMap'
import { GatewayResponseBody } from '../shared/apiTypes'
import { safeJson } from '../shared/json'
import { IPC } from '../shared/ipc'
import { MassMessagesStore } from './massMessagesStore'
import { JobsStore } from './jobsStore'
import { MassMessagesCacheStore } from './massMessagesCacheStore'


let mainWindow: BrowserWindow | null = null
let licenseSessionId: string | null = null
const workerChildren = new Map<string, any>()
const workerPending = new Set<string>()
const workerStopping = new Set<string>()
let configsCache: { t: number, items: Array<{ id: string, name: string, model: string }> } | null = null

function resolveRendererUrl() {
  const devServerUrl = process.env.VITE_DEV_SERVER_URL
  if (devServerUrl) return devServerUrl
  const indexPath = path.join(__dirname, '..', 'renderer', 'index.html')
  return 'file://' + indexPath
}

/**
 * Get portable data directory
 * - Dev: .dev-data in project root (не коммитится)
 * - Production: data/ рядом с .exe файлом (portable)
 */
function getPortableDataDir(): string {
  const isDev = !!process.env.VITE_DEV_SERVER_URL
  
  if (isDev) {
    // Development: локальная папка в проекте
    return path.join(process.cwd(), '.dev-data')
  }
  
  // Production: рядом с exe для portable
  const exePath = app.getPath('exe')
  const exeDir = path.dirname(exePath)
  return path.join(exeDir, 'data')
}

/**
 * Extract last fatal error from worker log file
 * Returns user-friendly error message based on exit code and log content
 */
async function extractLastErrorFromLog(logPath: string, exitCode: number): Promise<string | null> {
  try {
    const exists = await fs.pathExists(logPath)
    if (!exists) return getErrorMessageByExitCode(exitCode)
    
    // Read file efficiently - only last 500 lines max (prevents memory issues)
    const content = await fs.readFile(logPath, 'utf8')
    const allLines = content.split('\n')
    const lines = allLines.slice(-500).filter(l => l.trim())
    
    // Look for fatal errors in reverse order (most recent first)
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i]
      try {
        // Try to parse as JSON log entry
        const match = line.match(/\[.*?\]\s+(.+)$/)
        if (!match) continue
        
        const jsonStr = match[1]
        const entry = JSON.parse(jsonStr)
        
        if (entry.fatal === true || entry.type === 'uncaughtException') {
          const rawError = entry.error || entry.message || entry.reason || ''
          return formatErrorForUser(String(rawError), exitCode)
        }
      } catch {
        // Not JSON or invalid, skip
        continue
      }
    }
    
    // No fatal error found in log, use exit code
    return getErrorMessageByExitCode(exitCode)
  } catch (e) {
    console.error('[main] Error reading log file:', e)
    return getErrorMessageByExitCode(exitCode)
  }
}

/**
 * Map exit codes to user-friendly messages
 */
function getErrorMessageByExitCode(code: number): string {
  switch (code) {
    case 1:
      return 'Worker stopped unexpectedly'
    case 2:
      return 'Fatal error occurred'
    case 3:
      return 'Dolphin Anty is not running'
    case 4:
      return 'Dolphin Anty profile is already running'
    default:
      return `Worker exited with code ${code}`
  }
}

/**
 * Format raw error messages into user-friendly text
 */
function formatErrorForUser(rawError: string, exitCode?: number): string {
  const error = String(rawError || '').trim()
  
  // Known error patterns with user-friendly messages
  if (error === 'ANTY_UNAVAILABLE' || /anty.*not.*running/i.test(error)) {
    return 'Dolphin Anty is not running. Please start it first.'
  }
  
  if (error === 'ANTY_PROFILE_ALREADY_RUNNING' || /profile.*already.*running/i.test(error) || /already.*started/i.test(error)) {
    return 'Dolphin Anty profile is already running. Please close it first, then try to start the worker again.'
  }
  
  if (error === 'PROFILE_ID_REQUIRED' || /profile.*required/i.test(error)) {
    return 'Profile ID is not configured. Please configure the worker.'
  }
  
  if (error === 'SECRETS_MISSING' || /secrets.*missing/i.test(error)) {
    return 'License or configuration missing. Check settings.'
  }
  
  if (/SELECTOR_DRIFT/i.test(error)) {
    return 'Website layout changed. Worker needs update.'
  }
  
  if (/timeout/i.test(error) || /timed out/i.test(error)) {
    return 'Operation timed out. Website may be slow.'
  }
  
  if (/network/i.test(error) || /ECONNREFUSED/i.test(error)) {
    return 'Network connection failed. Check internet.'
  }
  
  if (/WORKER_UID_REQUIRED/i.test(error)) {
    return 'Worker UID missing. Internal error.'
  }
  
  if (/WORKER_CONFIG_ID/i.test(error) || /config.*missing/i.test(error)) {
    return 'AI configuration missing. Please configure the worker.'
  }
  
  if (/license.*invalid/i.test(error) || /license.*expired/i.test(error)) {
    return 'License issue. Check your license key in settings.'
  }
  
  if (/gateway.*error/i.test(error) || /api.*error/i.test(error)) {
    return 'API connection error. Service may be unavailable.'
  }
  
  if (/authentication.*fail/i.test(error) || /unauthorized/i.test(error)) {
    return 'Authentication failed. Check your credentials.'
  }
  
  if (/fansly.*login/i.test(error) || /not.*logged.*in/i.test(error)) {
    return 'Not logged into Fansly. Please log in via browser.'
  }
  
  if (/messages.*not.*found/i.test(error)) {
    return 'Messages page not accessible. Check Fansly account.'
  }
  
  if (/composer.*missing/i.test(error) || /send.*button.*missing/i.test(error)) {
    return 'Chat interface changed. Worker needs update.'
  }
  
  if (/MASS_MESSAGE_TABLE_NOT_FOUND/i.test(error)) {
    return 'Mass message table not found. It may have been deleted.'
  }
  
  if (/MASS_MESSAGE_RULE_NOT_FOUND/i.test(error)) {
    return 'Mass message rule not found. It may have been deleted.'
  }
  
  if (/cleanup.*failed/i.test(error) || /Worker stopped to prevent spam/i.test(error)) {
    return 'Mass message cleanup failed. Worker stopped to prevent spam. Check logs and restart.'
  }
  
  if (/no_unread/i.test(error)) {
    return 'No unread messages found. Worker will retry.'
  }
  
  if (/confirmation_not_observed/i.test(error)) {
    return 'Message send confirmation timeout. Fansly may be slow.'
  }
  
  if (/send_enabled_timeout/i.test(error)) {
    return 'Send button timeout. Fansly UI may be slow or changed.'
  }
  
  if (/composer_textarea_missing/i.test(error)) {
    return 'Chat composer not found. Website may have changed.'
  }
  
  if (/checkbox_not_toggled/i.test(error) || /list.*add.*failed/i.test(error)) {
    return 'Failed to update list selection. Website may have changed.'
  }
  
  if (/warmup.*not.*found/i.test(error) || /dialog.*completed.*not.*found/i.test(error)) {
    return 'Required list not found. Check list names in Fansly.'
  }
  
  if (/fifth_item.*missing/i.test(error) || /menu.*items.*less/i.test(error)) {
    return 'Menu structure changed. Worker needs update.'
  }
  
  if (/plus_not_clickable/i.test(error) || /modal.*not.*open/i.test(error)) {
    return 'UI interaction failed. Website may have changed.'
  }
  
  if (/plus_not_clickable_after_retries/i.test(error) || /include_exclude_plus/i.test(error)) {
    return 'Failed to add list. Fansly UI may be slow or changed.'
  }
  
  if (/vault.*album.*not.*found/i.test(error)) {
    return 'Media vault album not found. Check album name.'
  }
  
  if (/file.*not.*found.*vault/i.test(error)) {
    return 'Media file not found in vault. Check file names.'
  }
  
  if (/no_unread_after_refresh/i.test(error)) {
    return 'No unread messages after refresh. Waiting for new messages.'
  }
  
  if (/dialog_open_attempt_failed/i.test(error) || /chat_container.*not.*found/i.test(error)) {
    return 'Failed to open chat. Fansly may be slow or unresponsive.'
  }
  
  if (/block_button_not_found/i.test(error) || /block_icon_not_found/i.test(error)) {
    return 'Block button not found. Menu structure may have changed.'
  }
  
  // If error is very technical, simplify it
  if (error.length > 120) {
    const firstLine = error.split('\n')[0].slice(0, 120)
    return firstLine + '...'
  }
  
  // Handle empty or whitespace-only errors
  if (!error || !error.trim()) {
    return getErrorMessageByExitCode(exitCode || 1)
  }
  
  // Capitalize first letter, add period if missing for unknown errors
  const cleaned = error.charAt(0).toUpperCase() + error.slice(1)
  return cleaned.endsWith('.') || cleaned.endsWith('?') || cleaned.endsWith('!') 
    ? cleaned 
    : cleaned + '.'
}

function resolveWindowIcon(): string | null {
  // Explicitly set window icon for proper taskbar display on Windows
  // This is critical with custom title bar (frame: false)
  try {
    const isDev = !!process.env.VITE_DEV_SERVER_URL
    if (isDev) {
      // Development: use PNG from build directory
      const devIcon = path.join(process.cwd(), 'build', 'icon.png')
      return fs.existsSync(devIcon) ? devIcon : null
    }
    
    // Production: icon.png is copied to resources/ via extraResources in electron-builder.yml
    // NOTE: PNG works fine for Electron on Windows. For best quality, you could create
    // a multi-size icon.ico (16x16, 32x32, 48x48, 256x256) and add it to extraResources
    const prodIcon = path.join(process.resourcesPath, 'icon.png')
    if (fs.existsSync(prodIcon)) {
      return prodIcon
    }
    
    return null
  } catch (e) {
    console.error('[main] Failed to resolve window icon:', e)
    return null
  }
}

async function createWindow() {
  const baseDir = getPortableDataDir()
  await fs.ensureDir(path.join(baseDir, 'logs'))

  mainWindow = new BrowserWindow({
    width: 1080,
    height: 720,
    minWidth: 800,
    minHeight: 600,
    resizable: true,
    autoHideMenuBar: true,
    title: 'Fansly AI',
    frame: false, // Полностью кастомная title bar
    backgroundColor: '#0e0e0e', // Соответствует темной теме
    // Do not set icon in production to inherit the .exe icon for taskbar/window
    icon: resolveWindowIcon() || undefined,
    webPreferences: {
      devTools: !app.isPackaged, // Disabled in production, enabled in dev
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  const url = resolveRendererUrl()
  if (url.startsWith('http')) {
    let attempts = 0
    const tryLoad = async () => {
      if (!mainWindow) return
      try {
        await mainWindow.loadURL(url)
      } catch {
        if (attempts < 120) { // ~60s total
          attempts++
          setTimeout(tryLoad, 500)
        }
      }
    }
    await tryLoad()
  } else {
    await mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'))
  }

  // Explicitly set icon after window is created for Windows taskbar
  // This ensures the icon is properly displayed in taskbar with custom title bar
  const iconPath = resolveWindowIcon()
  if (iconPath && process.platform === 'win32') {
    try {
      mainWindow.setIcon(iconPath)
    } catch (e) {
      console.error('[main] Failed to set window icon:', e)
    }
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

// IPC HANDLERS
async function registerIpcHandlers() {
  const baseDir = getPortableDataDir()
  const workers = new WorkersRegistry(baseDir)
  const massMessages = new MassMessagesStore(baseDir)
  const jobs = new JobsStore(baseDir)
  const massMessagesCache = new MassMessagesCacheStore(baseDir)
  try { await workers.reapOrphans() } catch {}
  // Clear all errors from previous session on app startup
  try { await workers.clearAllErrors() } catch {}

  function mapMassMessagesError(err: any): string {
    const msg = String(err?.message || err || '')
    if (msg === 'INVALID_TIME_FORMAT_HH_MM') return 'Неверный формат времени (HH:MM)'
    if (msg === 'INVALID_SCHEDULE_DAY') return 'Неверный день недели в расписании'
    if (msg === 'INVALID_SCHEDULE_KIND') return 'Неверный тип расписания'
    if (msg === 'TABLE_NOT_FOUND') return 'Таблица не найдена'
    if (msg === 'JOB_NOT_FOUND') return 'Задача не найдена'
    if (/NAME_NOT_UNIQUE/.test(msg)) return 'Имя уже используется'
    if (msg === 'ID_CONFLICT') return 'Конфликт идентификатора таблицы (файл уже существует)'
    if (msg === 'Cache entry text cannot be empty') return 'Текст рассылки не может быть пустым'
    if (msg === 'Cache entry must have workerUid, tableId and ruleId') return 'Ошибка кэша: отсутствуют обязательные поля (workerUid/tableId/ruleId)'
    if (msg === 'Failed to acquire cache lock') return 'Не удалось получить доступ к кэшу (превышен таймаут)'
    return msg || 'Ошибка операции'
  }
  // Helper: aggregate worker cache with legacy per-table caches for backward compatibility
  async function getWorkerCacheEntries(workerUid: string, limit?: number) {
    const primary = await massMessagesCache.getEntriesToDelete(String(workerUid || ''), undefined)
    const results = Array.isArray(primary) ? [...primary] : []

    try {
      const all = await massMessages.listTables()
      const related = all.filter(t => t.workerUid === workerUid)
      const CACHE_DIR = path.join(baseDir, 'mass-messages-cache')
      const now = Date.now()
      const WINDOW_MS = 24 * 60 * 60 * 1000
      const sanitize = (id: string) => String(id || '').replace(/[^a-zA-Z0-9_-]/g, '_')
      for (const t of related) {
        const legacyPath = path.join(CACHE_DIR, `${sanitize(t.id)}.json`)
        const exists = await fs.pathExists(legacyPath)
        if (!exists) continue
        try {
          const entries: any[] = await fs.readJson(legacyPath)
          for (const e of Array.isArray(entries) ? entries : []) {
            const sentAtMs = new Date(String(e?.sentAt || '')).getTime()
            if (!isFinite(sentAtMs) || (now - sentAtMs) >= WINDOW_MS) continue
            results.push({
              workerUid,
              id: String(e?.id || ''),
              tableId: String(t.id || ''),
              ruleId: String(e?.ruleId || ''),
              text: String(e?.text || ''),
              sentAt: new Date(sentAtMs).toISOString(),
              metadata: e?.metadata || {}
            })
          }
        } catch {}
      }
    } catch {}

    // Sort asc by sentAt and keep last N if limit specified
    results.sort((a: any, b: any) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime())
    const final = typeof limit === 'number' && isFinite(limit) && limit > 0 ? results.slice(-limit) : results
    return final
  }

  // Zod schemas for mass messages import/patch
  const scheduleSchema = z.union([
    z.object({ kind: z.literal('daily') }),
    z.object({ kind: z.literal('weekly'), day: z.enum(['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']) })
  ])
  const ruleSchema = z.object({
    id: z.string().optional(),
    schedule: scheduleSchema,
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    text: z.string().max(999),
    album: z.string().max(30),
    fileNames: z.array(z.string().max(100)).max(10),
    permissionsPreset: z.string().max(100).optional()
  })
  const tableSchema = z.object({
    id: z.string().optional(),
    name: z.string().min(1).max(30),
    workerUid: z.string().min(1),
    includeFollowers: z.boolean(),
    excludeOfflineUsers: z.boolean(),
    includeLists: z.string().max(30),
    excludeLists: z.string().max(30),
    timeZone: z.literal('Europe/Moscow'),
    rules: z.array(ruleSchema).max(200), // Match frontend limit
    permissionsPreset: z.string().max(30),
    autoCleanup: z.boolean()
  })

  // Simple scheduler: generate due jobs for today (Europe/Moscow) every 15s
  const DAY_MAP: Record<string, number> = { Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6, Sunday: 0 }
  const MOSCOW_OFFSET_MS = 3 * 3600000 // UTC+3, no DST
  
  function moscowNow(): Date {
    // Convert current UTC time to Moscow time (UTC+3)
    // Use timestamp directly to avoid timezone issues
    const utcNow = new Date()
    return new Date(utcNow.getTime() + MOSCOW_OFFSET_MS)
  }
  
  function plannedTodayUtc(rule: { schedule: any, time: string }, refUtc: Date, maxAgeMs: number = 10 * 60 * 1000): string | null {
    const nowMsk = moscowNow()
    const [hh, mm] = rule.time.split(':').map(x => parseInt(x, 10))
    if (Number.isNaN(hh) || Number.isNaN(mm)) return null
    
    // Create target time in Moscow timezone for today
    // Use Date.UTC to avoid local timezone issues
    const targetMsk = new Date(Date.UTC(
      nowMsk.getUTCFullYear(),
      nowMsk.getUTCMonth(),
      nowMsk.getUTCDate(),
      hh,
      mm,
      0,
      0
    ))
    
    // Handle weekly schedule
    if (rule.schedule?.kind === 'weekly') {
      const targetDow = DAY_MAP[String(rule.schedule?.day || '')] ?? -1
      if (targetDow === -1) return null
      if (nowMsk.getUTCDay() !== targetDow) return null
    }
    
    // Create jobs 2 minutes ahead to ensure they're ready when needed
    // Worker won't execute them until planned time
    const AHEAD_MS = 2 * 60 * 1000 // 2 minutes
    
    // For daily schedule
    if (rule.schedule?.kind === 'daily') {
      const timeUntil = targetMsk.getTime() - nowMsk.getTime()
      
      // Future: create if within 2 minutes ahead
      if (timeUntil > 0 && timeUntil <= AHEAD_MS) {
        const utcMs = targetMsk.getTime() - MOSCOW_OFFSET_MS
        return new Date(utcMs).toISOString()
      }
      
      // Past: create if within TTL window (10 minutes)
      if (timeUntil <= 0) {
        const ageMs = -timeUntil
        if (ageMs > maxAgeMs) return null // Too old, expired
        const utcMs = targetMsk.getTime() - MOSCOW_OFFSET_MS
        return new Date(utcMs).toISOString()
      }
      
      return null // Too far in future
    } else if (rule.schedule?.kind === 'weekly') {
      const timeUntil = targetMsk.getTime() - nowMsk.getTime()
      
      // Future: create if within 2 minutes ahead
      if (timeUntil > 0 && timeUntil <= AHEAD_MS) {
        const utcMs = targetMsk.getTime() - MOSCOW_OFFSET_MS
        return new Date(utcMs).toISOString()
      }
      
      // Past: create if within TTL window
      if (timeUntil <= 0) {
        const ageMs = -timeUntil
        if (ageMs > maxAgeMs) return null // Too old
        const utcMs = targetMsk.getTime() - MOSCOW_OFFSET_MS
        return new Date(utcMs).toISOString()
      }
      
      return null // Too far in future
    } else {
      return null // Unknown schedule type
    }
  }
  let schedulerTimer: NodeJS.Timeout | null = null
  async function schedulerTick(): Promise<void> {
    try {
      const list = await massMessages.listTables()
      for (const t of list) {
        const full = await massMessages.getTable(t.id)
        if (!full) continue
        for (const r of full.rules || []) {
          const plannedAtUtc = plannedTodayUtc(r, new Date())
          if (!plannedAtUtc) continue
          await jobs.upsertScheduled(full.id, r.id!, full.workerUid, plannedAtUtc)
        }
      }
    } catch {}
  }
  async function maintenanceTick(): Promise<void> {
    try { 
      await jobs.requeueExpiredRunning(new Date())
      // Delete scheduled jobs older than 10 minutes to prevent accumulation of stale jobs
      // 10 minutes allows sequential execution of 2-3 jobs scheduled at same time
      await jobs.deleteExpiredScheduled(new Date(), 10 * 60 * 1000)
    } catch {}
  }

  function startScheduler() {
    if (schedulerTimer) return
    // Immediate tick for restart resilience
    Promise.all([
      schedulerTick().catch(() => {}),
      jobs.prune(1000).catch(() => {}),
      maintenanceTick().catch(() => {}),
      massMessagesCache.pruneAll().catch(() => {})
    ]).catch(() => {})
    schedulerTimer = setInterval(() => {
      Promise.all([
        schedulerTick().catch(() => {}),
        jobs.prune(1000).catch(() => {}),
        maintenanceTick().catch(() => {}),
        massMessagesCache.pruneAll().catch(() => {})
      ]).catch(() => {})
    }, 15000)
  }
  startScheduler()
  async function requestGateway(pathname: string, options: { method?: string, body?: any, openAiKey?: string, requireLicense?: boolean } = {}) {
    const method = options.method || 'POST'
    const requireLicense = options.requireLicense !== false
    const headers: Record<string, string> = {}
    if (requireLicense) {
      const licenseKey = await readEnvValue('LICENSE_KEY')
      if (!licenseKey) throw new Error('LICENSE_MISSING')
      if (!licenseSessionId) throw new Error('SESSION_MISSING')
      headers['X-LICENSE-KEY'] = licenseKey
      headers['X-LICENSE-SESSION'] = licenseSessionId
    }
    const init: any = { method, headers }
    if (method.toUpperCase() === 'POST' || method.toUpperCase() === 'PUT' || method.toUpperCase() === 'PATCH') {
      headers['Content-Type'] = 'application/json'
      init.body = options.body ? JSON.stringify(options.body) : '{}'
    }
    
    // Retry logic with timeout for network reliability
    let lastError: Error | null = null
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 60000) // 60s timeout
        
        try {
          const res = await fetch(GATEWAY_BASE_URL + pathname, { ...init, signal: controller.signal })
          clearTimeout(timeout)
          
          if (!res.ok) {
            const text = await res.text().catch(() => '')
            // Don't retry on 4xx errors
            if (res.status >= 400 && res.status < 500) {
              throw new Error(mapGatewayError(text) || `GATEWAY_${res.status}`)
            }
            // Retry on 5xx
            if (attempt < 3) {
              lastError = new Error(mapGatewayError(text) || `GATEWAY_${res.status}`)
              await new Promise(resolve => setTimeout(resolve, 2000 * attempt))
              continue
            }
            throw new Error(mapGatewayError(text) || `GATEWAY_${res.status}`)
          }
          const text = await res.text().catch(() => '')
          return safeJson<GatewayResponseBody | any>(text, {})
        } finally {
          clearTimeout(timeout)
        }
      } catch (e: any) {
        lastError = e
        // Retry on network errors
        if (attempt < 3 && (e.name === 'AbortError' || e.message?.includes('fetch'))) {
          await new Promise(resolve => setTimeout(resolve, 2000 * attempt))
          continue
        }
        throw e
      }
    }
    
    throw lastError || new Error('Gateway request failed')
  }

  async function getConfigsListCached(): Promise<Array<{ id: string, name: string, model: string }>> {
    const TTL_MS = 10 * 60 * 1000
    const now = Date.now()
    if (configsCache && (now - configsCache.t) < TTL_MS) {
      // Serve cached immediately, kick off background revalidation to catch license revocation
      ;(async () => {
        try {
          const fresh = await requestGateway('/configs', { method: 'GET' })
          const list = Array.isArray(fresh) ? fresh : []
          configsCache = { t: Date.now(), items: list }
        } catch (e: any) {
          // If license/session is invalidated, drop cache
          const msg = String(e?.message || '')
          if (msg.includes('License') || msg.includes('SESSION') || msg.includes('LICENSE_')) {
            configsCache = null
          }
        }
      })().catch(() => {})
      return configsCache.items
    }
    const items = await requestGateway('/configs', { method: 'GET' })
    const list = Array.isArray(items) ? items : []
    configsCache = { t: now, items: list }
    return list
  }

  // Schemas for IPC validation
  const licenseKeySchema = z.string().min(1).max(256)
  const envKeySchema = z.string().min(1).max(128)
  const envValueSchema = z.string().max(4096)
  const workerUpdateSchema = z.object({
    uid: z.string().min(1),
    name: z.string().min(1).max(200).optional(),
    profileId: z.string().max(200).optional(),
    // allow empty string to clear selection; otherwise must be UUID
    configId: z.union([z.string().uuid(), z.literal('')]).optional()
  })

  ipcMain.handle(IPC.APP_BOOTSTRAP, async () => {
    await ensureEnvLoaded()
    const hasLicense = !!(await readEnvValue('LICENSE_KEY'))
    // If license exists but no active session — auto-activate to create a new session for this run
    if (hasLicense && !licenseSessionId) {
      try {
        const licenseKey = (await readEnvValue('LICENSE_KEY'))!
        const data = await requestGateway('/auth/activate', { method: 'POST', body: { license_key: licenseKey }, requireLicense: false })
        licenseSessionId = (data as any).session_id || null
      } catch {}
    }
    return { hasLicense }
  })

  ipcMain.handle(IPC.LICENSE_ACTIVATE, async (_e, licenseKey: string) => {
    licenseKey = licenseKeySchema.parse(String(licenseKey || '').trim())
    const res = await fetch(GATEWAY_BASE_URL + '/auth/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ license_key: licenseKey })
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      throw new Error(mapGatewayError(text) || 'LICENSE_ACTIVATE_FAILED')
    }
    const data = await res.json().catch(() => ({})) as any
    licenseSessionId = data.session_id || null
    await upsertEnvValue('LICENSE_KEY', licenseKey)
    // Reset configs cache on license change
    configsCache = null
    return { session_id: licenseSessionId }
  })

  ipcMain.handle(IPC.ENV_READ, async (_e, key: string) => {
    return await readEnvValue(key)
  })

  ipcMain.handle(IPC.ENV_SAVE, async (_e, key: string, value: string) => {
    key = envKeySchema.parse(String(key || '').trim())
    value = envValueSchema.parse(String(value || ''))
    await upsertEnvValue(key, value)
    return { ok: true }
  })

  ipcMain.handle(IPC.CONFIGS_LIST, async () => {
    return await getConfigsListCached()
  })

  ipcMain.handle(IPC.WORKERS_LIST, async () => {
    const list = await workers.listWorkers()
    const withProfiles = await Promise.all(list.map(async w => {
      const profileId = await readEnvValue(`PROFILE_ID__${w.uid}`)
      const configId = await readEnvValue(`CONFIG_ID__${w.uid}`)
      const isPending = workerPending.has(w.uid)
      const isStopping = workerStopping.has(w.uid)
      const stopped = isPending || isStopping
      return { ...w, profileId, configId, stopped }
    }))
    return withProfiles
  })

  ipcMain.handle(IPC.WORKERS_ADD, async () => {
    return await workers.addWorker()
  })

  ipcMain.handle(IPC.WORKERS_UPDATE, async (_e, payload: { uid: string, name?: string, profileId?: string, configId?: string }) => {
    const p = workerUpdateSchema.parse({
      uid: String(payload?.uid || ''),
      name: payload?.name !== undefined ? String(payload.name).trim() : undefined,
      profileId: payload?.profileId !== undefined ? String(payload.profileId).trim() : undefined,
      configId: payload?.configId !== undefined ? String(payload.configId).trim() : undefined
    })
    if (p.name !== undefined) await workers.renameWorker(p.uid, p.name)
    if (p.profileId !== undefined) {
      const trimmed = String(p.profileId || '').trim()
      // Allow empty to clear value without error
      if (trimmed.length === 0) {
        await upsertEnvValue(`PROFILE_ID__${p.uid}`, '')
        return { ok: true }
      }
      if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) throw new Error('PROFILE_ID_INVALID_ALLOWED_[A-Za-z0-9_-]')
      // ensure unique profile id
      const list = await workers.listWorkers()
      for (const w of list) {
        if (w.uid !== p.uid) {
          const otherPid = await readEnvValue(`PROFILE_ID__${w.uid}`)
          if (otherPid && otherPid === trimmed) throw new Error('PROFILE_ID_NOT_UNIQUE')
        }
      }
      await upsertEnvValue(`PROFILE_ID__${p.uid}`, trimmed)
    }
    if (p.configId !== undefined) {
      const trimmed = String(p.configId || '').trim()
      // Allow empty to clear
      if (trimmed.length === 0) {
        await upsertEnvValue(`CONFIG_ID__${p.uid}`, '')
      } else {
        // basic validation: UUID format already ensured by zod; just save
        await upsertEnvValue(`CONFIG_ID__${p.uid}`, trimmed)
      }
    }
    return { ok: true }
  })

  ipcMain.handle(IPC.WORKERS_DELETE, async (_e, uid: string) => {
    await workers.deleteWorker(uid)
    // Clear related PROFILE_ID__<uid> in .env if exists
    await deleteEnvKey(`PROFILE_ID__${uid}`)
    await deleteEnvKey(`CONFIG_ID__${uid}`)
    try { await massMessagesCache.deleteForWorker(String(uid || '')) } catch {}
    return { ok: true }
  })

  ipcMain.handle(IPC.WORKERS_START, async (_e, uid: string) => {
    const licenseKey = await readEnvValue('LICENSE_KEY')
    const profileId = await readEnvValue(`PROFILE_ID__${uid}`)
    const configId = await readEnvValue(`CONFIG_ID__${uid}`)
    
    // Validate prerequisites and set lastError if missing
    if (!profileId) {
      await workers.setLastError(uid, formatErrorForUser('PROFILE_ID_REQUIRED'))
      throw new Error('PROFILE_ID_REQUIRED')
    }
    if (!licenseKey || !licenseSessionId || !configId) {
      await workers.setLastError(uid, formatErrorForUser('SECRETS_MISSING'))
      throw new Error('SECRETS_MISSING')
    }

    if (workerChildren.has(uid) || workerPending.has(uid)) {
      return { ok: true }
    }

    workerPending.add(uid)
    const child = fork(path.join(__dirname, '..', 'worker', 'index.js'), [uid], {
      env: {
        ...process.env,
        NODE_ENV: process.env.NODE_ENV || 'production',
        WORKER_SESSION_ID: licenseSessionId,
        WORKER_LOG_FILE: path.join(baseDir, 'logs', `worker-${uid}.log`),
        WORKER_CONFIG_ID: String(configId || ''),
        WORKER_DATA_DIR: baseDir
      },
      stdio: 'ignore'
    })
    await workers.setPid(uid, child.pid)
    child.on('message', async (msg: any) => {
      try {
        if (msg && msg.type === 'fatal' && msg.message) {
          // Log fatal message for debugging, but don't show popup
          // Error will be captured via extractLastErrorFromLog on exit
          console.error(`[main] Worker ${uid} fatal:`, msg.message)
          return
        }
        // Lightweight RPC for mass message jobs
        if (msg && msg.rpc === 'massMessages' && typeof msg.id !== 'undefined' && typeof msg.op === 'string') {
          const rid = msg.id
          const op = msg.op
          try {
            if (op === 'jobs_next') {
              const workerUid = String(msg.workerUid || '')
              await jobs.requeueExpiredRunning(new Date())
              const res = await jobs.leaseNext(workerUid, new Date(), 120000)
              child.send({ rpc: 'massMessages', id: rid, ok: true, result: res })
              return
            }
            if (op === 'jobs_complete') {
              const jobId = String(msg.jobId || '')
              try { await jobs.complete(jobId) } catch (e: any) { if (String(e?.message || '') !== 'JOB_NOT_FOUND') throw e }
              child.send({ rpc: 'massMessages', id: rid, ok: true })
              return
            }
            if (op === 'jobs_fail') {
              const jobId = String(msg.jobId || '')
              const error = String(msg.error || '')
              try { await jobs.fail(jobId, error) } catch (e: any) { if (String(e?.message || '') !== 'JOB_NOT_FOUND') throw e }
              child.send({ rpc: 'massMessages', id: rid, ok: true })
              return
            }
            if (op === 'jobs_extend') {
              const jobId = String(msg.jobId || '')
              const workerUid = String(msg.workerUid || '')
              const extendMs = Math.max(1000, Number(msg.extendMs || 0))
              await jobs.extendLease(jobId, workerUid, new Date(), extendMs, 10 * 60 * 1000)
              child.send({ rpc: 'massMessages', id: rid, ok: true })
              return
            }
            if (op === 'cache_add') {
              const entry = await massMessagesCache.add({
                workerUid: String(uid || ''),
                tableId: String(msg.tableId || ''),
                ruleId: String(msg.ruleId || ''),
                text: String(msg.text || ''),
                metadata: msg.metadata || {}
              })
              child.send({ rpc: 'massMessages', id: rid, ok: true, result: entry })
              return
            }
            if (op === 'cache_get') {
              const workerUid = String(uid || '')
              const limit = msg.limit !== undefined ? Number(msg.limit) : undefined
              const entries = await getWorkerCacheEntries(workerUid, limit)
              child.send({ rpc: 'massMessages', id: rid, ok: true, result: entries })
              return
            }
            if (op === 'payload_get') {
              const tableId = String(msg.tableId || '')
              const ruleId = String(msg.ruleId || '')
              const table = await massMessages.getTable(tableId)
              if (!table) throw new Error('TABLE_NOT_FOUND')
              const rule = Array.isArray(table.rules) ? table.rules.find((r: any) => r && r.id === ruleId) : null
              if (!rule) throw new Error('RULE_NOT_FOUND')
              const payload = {
                includeFollowers: table.includeFollowers,
                excludeOfflineUsers: table.excludeOfflineUsers,
                includeLists: table.includeLists,
                excludeLists: table.excludeLists,
                text: rule.text,
                album: rule.album,
                fileNames: rule.fileNames,
                permissionsPreset: table.permissionsPreset,
                autoCleanup: table.autoCleanup
              }
              child.send({ rpc: 'massMessages', id: rid, ok: true, result: payload })
              return
            }
            child.send({ rpc: 'massMessages', id: rid, ok: false, error: 'UNKNOWN_OP' })
          } catch (e: any) {
            child.send({ rpc: 'massMessages', id: rid, ok: false, error: String(e?.message || e || 'ERR') })
          }
        }
      } catch {}
    })
    child.on('exit', async (code, signal) => {
      // Check if this was a graceful stop BEFORE clearing flags
      const wasGracefulStop = workerStopping.has(uid)
      
      workerChildren.delete(uid)
      workerPending.delete(uid)
      workerStopping.delete(uid)
      await workers.markRunning(uid, false)
      await workers.setPid(uid, null as any)
      
      // Extract last error from log if exit was not graceful
      if (code !== 0 && code !== null && !wasGracefulStop) {
        try {
          const logPath = path.join(baseDir, 'logs', `worker-${uid}.log`)
          const lastError = await extractLastErrorFromLog(logPath, code)
          if (lastError) {
            await workers.setLastError(uid, lastError)
          }
        } catch (e) {
          console.error(`[main] Failed to extract error for worker ${uid}:`, e)
        }
      }
    })
    await workers.markRunning(uid, true)
    await workers.clearLastError(uid) // Clear previous errors on successful start
    workerChildren.set(uid, child)
    workerPending.delete(uid)
    return { ok: true }
  })

  ipcMain.handle(IPC.WORKERS_STOP, async (_e, uid: string) => {
    const child = workerChildren.get(uid)
    workerStopping.add(uid)
    if (child) {
      try { child.kill('SIGTERM') } catch {}
      workerChildren.delete(uid)
      // keep stopping=true until child 'exit' handler clears it
    } else {
      // nothing to stop; clear transient flags immediately
      workerStopping.delete(uid)
    }
    workerPending.delete(uid)
    await workers.markRunning(uid, false)
    return { ok: true }
  })

  ipcMain.handle(IPC.LOGS_OPEN, async (_e, uid: string) => {
    const logPath = path.join(baseDir, 'logs', `worker-${uid}.log`)
    await fs.ensureFile(logPath)
    await shell.showItemInFolder(logPath)
    return { ok: true }
  })

  ipcMain.handle(IPC.UI_CONFIRM, async (_e, message: string) => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow
    const res = await dialog.showMessageBox(win!, {
      type: 'question',
      buttons: ['Cancel', 'Delete'],
      defaultId: 1,
      cancelId: 0,
      noLink: true,
      message: message || 'Are you sure?'
    })
    return { ok: res.response === 1 }
  })

  // Onboarding IPC
  ipcMain.handle(IPC.ONBOARDING_CHECK, async () => {
    const completed = await readEnvValue('ONBOARDING_COMPLETED')
    return { completed: completed === 'true' }
  })

  ipcMain.handle(IPC.ONBOARDING_COMPLETE, async () => {
    await upsertEnvValue('ONBOARDING_COMPLETED', 'true')
    return { ok: true }
  })

  // Mass Messages IPC
  ipcMain.handle(IPC.MASS_MESSAGES_TABLES_LIST, async () => {
    try { return await massMessages.listTables() } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })
  ipcMain.handle(IPC.MASS_MESSAGES_TABLE_GET, async (_e, id: string) => {
    try { return await massMessages.getTable(String(id || '')) } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })
  ipcMain.handle(IPC.MASS_MESSAGES_TABLE_CREATE, async (_e, input: any) => {
    try {
      const parsed = tableSchema.parse(input)
      const created = await massMessages.createTable(parsed as any)
      // No jobs to reconcile on create
      return created
    } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })
  ipcMain.handle(IPC.MASS_MESSAGES_TABLE_UPDATE, async (_e, id: string, patch: any) => {
    try {
      const parsed = tableSchema.partial().parse(patch || {})
      const updated = await massMessages.updateTable(String(id || ''), parsed as any)
      // Reconcile scheduled jobs for this table (retarget worker, drop removed rules)
      const validRuleIds = (updated.rules || []).map(r => r.id!)
      await jobs.reconcileForTable(updated.id, validRuleIds, updated.workerUid)
      return updated
    } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })
  ipcMain.handle(IPC.MASS_MESSAGES_TABLE_DELETE, async (_e, id: string) => {
    try {
      const tableId = String(id || '')
      // Fetch table to collect legacy ruleIds before deletion
      const existing = await massMessages.getTable(tableId)
      const legacyRuleIds = existing ? (existing.rules || []).map(r => r.id!) : []
      await massMessages.deleteTable(tableId)
      await jobs.deleteByTable(tableId, legacyRuleIds)
      return { ok: true }
    } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })
  ipcMain.handle(IPC.MASS_MESSAGES_TABLE_IMPORT, async (_e, payload: any) => {
    try {
      const parsed = tableSchema.parse(payload)
      const imported = await massMessages.importTable(parsed as any)
      // Reconcile scheduled jobs for imported table (same as update)
      // This ensures jobs are synced if we're updating an existing table
      const validRuleIds = (imported.rules || []).map(r => r.id!)
      await jobs.reconcileForTable(imported.id, validRuleIds, imported.workerUid)
      return imported
    } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })
  ipcMain.handle(IPC.MASS_MESSAGES_TABLE_EXPORT, async (_e, id: string) => {
    try { return await massMessages.exportTable(String(id || '')) } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })

  // Mass Messages Jobs IPC (MVP)
  ipcMain.handle(IPC.MASS_MESSAGES_JOBS_NEXT, async (_e, workerUid: string) => {
    try {
      await jobs.requeueExpiredRunning(new Date())
      return await jobs.leaseNext(String(workerUid || ''), new Date(), 120000)
    } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })
  ipcMain.handle(IPC.MASS_MESSAGES_JOBS_COMPLETE, async (_e, jobId: string) => {
    try {
      try { await jobs.complete(String(jobId || '')) } catch (e: any) {
        const msg = String(e?.message || '')
        if (msg !== 'JOB_NOT_FOUND') throw e
      }
      return { ok: true }
    } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })
  ipcMain.handle(IPC.MASS_MESSAGES_JOBS_FAIL, async (_e, jobId: string, error: string) => {
    try {
      try { await jobs.fail(String(jobId || ''), String(error || '')) } catch (e: any) {
        const msg = String(e?.message || '')
        if (msg !== 'JOB_NOT_FOUND') throw e
      }
      return { ok: true }
    } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })
  ipcMain.handle(IPC.MASS_MESSAGES_JOBS_EXTEND, async (_e, jobId: string, workerUid: string, extendMs: number) => {
    try {
      const ms = Math.max(1000, Number(extendMs || 0))
      await jobs.extendLease(String(jobId || ''), String(workerUid || ''), new Date(), ms, 10 * 60 * 1000)
      return { ok: true }
    } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })

  // Mass Messages Cache IPC
  ipcMain.handle(IPC.MASS_MESSAGES_CACHE_ADD, async (_e, payload: any) => {
    try {
      const entry = await massMessagesCache.add({
        workerUid: String((payload?.workerUid || '').trim() || ''),
        tableId: String(payload?.tableId || ''),
        ruleId: String(payload?.ruleId || ''),
        text: String(payload?.text || ''),
        metadata: payload?.metadata || {}
      })
      return entry
    } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })
  
  ipcMain.handle(IPC.MASS_MESSAGES_CACHE_GET, async (_e, workerUid: string, limit?: number) => {
    try {
      const entries = await getWorkerCacheEntries(String(workerUid || ''), limit)
      return entries
    } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })
  
  ipcMain.handle(IPC.MASS_MESSAGES_CACHE_DELETE_FOR_WORKER, async (_e, workerUid: string) => {
    try {
      await massMessagesCache.deleteForWorker(String(workerUid || ''))
      return { ok: true }
    } catch (e: any) { throw new Error(mapMassMessagesError(e)) }
  })

  // Window Controls IPC
  ipcMain.handle(IPC.WINDOW_MINIMIZE, () => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow
    if (win) win.minimize()
  })

  ipcMain.handle(IPC.WINDOW_MAXIMIZE, () => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow
    if (win) {
      if (win.isMaximized()) {
        win.unmaximize()
      } else {
        win.maximize()
      }
    }
  })

  ipcMain.handle(IPC.WINDOW_CLOSE, () => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow
    if (win) win.close()
  })

  ipcMain.handle(IPC.WINDOW_IS_MAXIMIZED, () => {
    const win = BrowserWindow.getFocusedWindow() || mainWindow
    return win ? win.isMaximized() : false
  })
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })
}

app.whenReady().then(async () => {
  // Set App User Model ID for Windows taskbar icon
  // This is critical for proper icon display with custom title bar (frame: false)
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.fansly.chatbot')
  }
  
  await registerIpcHandlers()
  await createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', async () => {
  // Ensure all worker child processes are terminated when UI exits
  for (const [uid, child] of workerChildren.entries()) {
    try { child.kill('SIGTERM') } catch {}
  }
  workerChildren.clear()
  
  // Clear all worker errors on app exit
  try {
    const baseDir = getPortableDataDir()
    const workers = new WorkersRegistry(baseDir)
    await workers.clearAllErrors()
  } catch (e) {
    console.error('[main] Failed to clear errors on quit:', e)
  }

  // Delete all expired scheduled jobs on app exit to prevent stale jobs on next start
  try {
    const baseDir = getPortableDataDir()
    const jobs = new JobsStore(baseDir)
    // Use 0ms TTL to delete all scheduled jobs, preventing unexpected executions on next app start
    await jobs.deleteExpiredScheduled(new Date(), 0)
  } catch (e) {
    console.error('[main] Failed to clear expired jobs on quit:', e)
  }
})

// Basic process-level error handlers for diagnostics
process.on('uncaughtException', (err) => {
  console.error('[main] uncaughtException', err)
})
process.on('unhandledRejection', (reason) => {
  console.error('[main] unhandledRejection', reason)
})


