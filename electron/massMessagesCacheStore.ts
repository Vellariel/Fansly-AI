import fs from 'fs-extra'
import path from 'path'
import crypto from 'crypto'
import type { MassMessageCacheEntry } from '../shared/apiTypes'

/**
 * MassMessagesCacheStore - manages cache of recently sent mass messages
 * 
 * Purpose:
 * - Track last sent mass messages per worker for automatic deletion
 * - Cache window: 24 hours (automatically pruned on access)
 * - Each worker has independent cache
 * - Cache is not deleted on table deletion
 */
export class MassMessagesCacheStore {
  private readonly baseDir: string
  private readonly cacheDir: string
  private readonly CACHE_WINDOW_MS = 24 * 60 * 60 * 1000 // 24 hours
  private readonly MAX_CACHE_ENTRIES = 3 // Maximum number of recent mass messages to track per worker

  constructor(baseDir: string) {
    this.baseDir = baseDir
    this.cacheDir = path.join(baseDir, 'mass-messages-cache')
  }

  private async ensureCacheDir(): Promise<void> {
    await fs.ensureDir(this.cacheDir)
  }

  private cacheFilePath(workerUid: string): string {
    // Sanitize workerUid to prevent path traversal attacks
    const sanitized = workerUid.replace(/[^a-zA-Z0-9_-]/g, '_')
    return path.join(this.cacheDir, `${sanitized}.json`)
  }

  /**
   * Add new cache entry after successful mass message send
   * Maintains maximum of MAX_CACHE_ENTRIES entries (FIFO)
   * Uses simple file locking to prevent race conditions
   */
  async add(entry: Omit<MassMessageCacheEntry, 'id' | 'sentAt'>): Promise<MassMessageCacheEntry> {
    await this.ensureCacheDir()
    
    // Validate entry
    if (!entry.text || entry.text.trim().length === 0) {
      throw new Error('Cache entry text cannot be empty')
    }
    if (!entry.workerUid || !entry.tableId || !entry.ruleId) {
      throw new Error('Cache entry must have workerUid, tableId and ruleId')
    }
    
    const newEntry: MassMessageCacheEntry = {
      id: crypto.randomUUID(),
      ...entry,
      sentAt: new Date().toISOString()
    }

    const filePath = this.cacheFilePath(entry.workerUid)
    
    // Simple file-based locking: use .lock file
    const lockFile = filePath + '.lock'
    let lockAcquired = false
    
    try {
      // Try to acquire lock (retry up to 5 seconds for slow disks)
      for (let i = 0; i < 50; i++) {
        try {
          await fs.writeFile(lockFile, Date.now().toString(), { flag: 'wx' })
          lockAcquired = true
          break
        } catch {
          // Check if lock file is stale (older than 30 seconds)
          // This accounts for slow disk I/O in worst case scenarios
          try {
            const lockContent = await fs.readFile(lockFile, 'utf8')
            const lockTime = parseInt(lockContent, 10)
            const now = Date.now()
            if (!isNaN(lockTime) && (now - lockTime) > 30000) {
              // Stale lock - remove it
              await fs.remove(lockFile)
              console.warn(`[massMessagesCacheStore] Removed stale lock file for worker ${entry.workerUid}`)
              continue // Retry lock acquisition
            }
          } catch {
            // Lock file doesn't exist or can't be read, just wait
          }
          await new Promise(resolve => setTimeout(resolve, 100))
        }
      }
      
      if (!lockAcquired) {
        throw new Error('Failed to acquire cache lock')
      }
      
      // Read existing cache
      const existing = await this.getForWorker(entry.workerUid)
      
      // Add new entry
      existing.push(newEntry)
      
      // Keep only last MAX_CACHE_ENTRIES entries (FIFO)
      // Sort by sentAt ascending, keep last N
      existing.sort((a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime())
      const limited = existing.slice(-this.MAX_CACHE_ENTRIES)
      
      // Write back
      await fs.writeJson(filePath, limited, { spaces: 2 })
      
      return newEntry
    } finally {
      // Always release lock
      if (lockAcquired) {
        await fs.remove(lockFile).catch(() => {})
      }
    }
  }

  /**
   * Get all cache entries for a worker (auto-prunes old entries)
   */
  async getForWorker(workerUid: string): Promise<MassMessageCacheEntry[]> {
    await this.ensureCacheDir()
    
    const filePath = this.cacheFilePath(workerUid)
    const exists = await fs.pathExists(filePath)
    
    if (!exists) {
      return []
    }

    try {
      const entries: MassMessageCacheEntry[] = await fs.readJson(filePath)
      
      // Auto-prune: remove entries older than 24 hours
      const now = Date.now()
      const pruned = entries.filter(entry => {
        const sentAt = new Date(entry.sentAt).getTime()
        return (now - sentAt) < this.CACHE_WINDOW_MS
      })
      
      // Write back if pruned
      if (pruned.length !== entries.length) {
        await fs.writeJson(filePath, pruned, { spaces: 2 })
      }
      
      return pruned
    } catch (e) {
      console.error(`[massMessagesCacheStore] Error reading cache for worker ${workerUid}:`, e)
      return []
    }
  }

  /**
   * Get entries to delete (sorted by sentAt)
   * Returns up to last N entries (most recent) within cache window
   * Default limit is MAX_CACHE_ENTRIES (3)
   * 
   * Note: Returns NEWEST N entries, not oldest, because we want to delete
   * the most recent mass messages that are still visible to users
   */
  async getEntriesToDelete(workerUid: string, limit?: number): Promise<MassMessageCacheEntry[]> {
    const all = await this.getForWorker(workerUid)
    const maxEntries = limit ?? this.MAX_CACHE_ENTRIES
    
    // Sort by sentAt ascending (oldest first)
    all.sort((a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime())
    
    // Return last N entries (most recent)
    return all.slice(-maxEntries)
  }

  /**
   * Delete cache for a specific worker
   * Also removes lock file if present
   */
  async deleteForWorker(workerUid: string): Promise<void> {
    await this.ensureCacheDir()
    
    const filePath = this.cacheFilePath(workerUid)
    const lockFile = filePath + '.lock'
    
    // Remove both cache file and lock file if they exist
    const exists = await fs.pathExists(filePath)
    if (exists) {
      await fs.remove(filePath)
    }
    
    const lockExists = await fs.pathExists(lockFile)
    if (lockExists) {
      await fs.remove(lockFile).catch(() => {})
    }
  }

  /**
   * Prune all caches (remove entries older than 24 hours)
   * Can be called periodically for maintenance
   * Continues on errors to ensure all files are processed
   * Also cleans up stale lock files (older than 1 minute)
   */
  async pruneAll(): Promise<void> {
    await this.ensureCacheDir()
    
    const files = await fs.readdir(this.cacheDir).catch(() => [])
    const now = Date.now()
    
    for (const file of files) {
      // Process cache files
      if (file.endsWith('.json')) {
        const workerUid = file.replace('.json', '')
        try {
          await this.getForWorker(workerUid) // Auto-prunes on access
        } catch (e) {
          // Log error but continue processing other files
          console.error(`[massMessagesCacheStore] Error pruning cache for worker ${workerUid}:`, e)
        }
      }
      
      // Clean up stale lock files (older than 30 seconds)
      // Matches the stale detection timeout in add() method
      if (file.endsWith('.lock')) {
        try {
          const lockPath = path.join(this.cacheDir, file)
          const lockContent = await fs.readFile(lockPath, 'utf8')
          const lockTime = parseInt(lockContent, 10)
          
          if (!isNaN(lockTime) && (now - lockTime) > 30000) {
            await fs.remove(lockPath)
            console.warn(`[massMessagesCacheStore] Removed stale lock file: ${file}`)
          }
        } catch (e) {
          // Lock file might be deleted by another process, ignore
        }
      }
    }
  }

  /**
   * Get statistics for debugging
   * Continues on errors to return partial stats
   */
  async getStats(): Promise<{ workerUid: string, count: number }[]> {
    await this.ensureCacheDir()
    
    const files = await fs.readdir(this.cacheDir).catch(() => [])
    const stats: { workerUid: string, count: number }[] = []
    
    for (const file of files) {
      if (!file.endsWith('.json')) continue
      
      const workerUid = file.replace('.json', '')
      try {
        const entries = await this.getForWorker(workerUid)
        stats.push({ workerUid, count: entries.length })
      } catch (e) {
        console.error(`[massMessagesCacheStore] Error getting stats for worker ${workerUid}:`, e)
      }
    }
    
    return stats
  }
}

