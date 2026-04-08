import fs from 'fs-extra'
import path from 'path'
import { randomBytes } from 'crypto'

export interface WorkerInfo {
  uid: string
  name: string
  createdAt: string
  running: boolean
  stopped?: boolean
  pid?: number
  lastError?: string
  lastErrorAt?: string
}

function generateUid(): string {
  return randomBytes(8).toString('hex') // 16 hex chars
}

export class WorkersRegistry {
  private filePath: string
  private items: WorkerInfo[] = []

  constructor(baseDir?: string) {
    const root = baseDir && baseDir.trim() ? baseDir : process.cwd()
    this.filePath = path.join(root, 'workers.json')
  }

  private async load(): Promise<void> {
    if (this.items.length) return
    if (!(await fs.pathExists(this.filePath))) {
      // Attempt migration from legacy cwd path
      try {
        const legacyPath = path.join(process.cwd(), 'workers.json')
        if (legacyPath !== this.filePath && (await fs.pathExists(legacyPath))) {
          const legacyContent = await fs.readFile(legacyPath, 'utf8').catch(() => '[]')
          try { this.items = JSON.parse(legacyContent || '[]') } catch { this.items = [] }
          await this.persist()
          return
        }
      } catch {}
      this.items = []
      await this.persist()
      return
    }
    const content = await fs.readFile(this.filePath, 'utf8').catch(() => '[]')
    try { this.items = JSON.parse(content || '[]') } catch { this.items = []; await this.persist() }
  }

  private async persist(): Promise<void> {
    await fs.writeFile(this.filePath, JSON.stringify(this.items, null, 2), 'utf8')
  }

  async listWorkers(): Promise<WorkerInfo[]> {
    await this.load()
    // Recalculate order by createdAt implicitly when rendering
    return this.items
  }

  async get(uid: string): Promise<WorkerInfo | undefined> {
    await this.load()
    return this.items.find(i => i.uid === uid)
  }

  async addWorker(): Promise<WorkerInfo> {
    await this.load()
    const uid = generateUid()
    const existingIndexes = new Set(this.items.map(i => Number((i.name.match(/^worker_(\d+)$/)?.[1] || 0))))
    let nextIndex = this.items.length + 1
    while (existingIndexes.has(nextIndex)) nextIndex++
    const item: WorkerInfo = {
      uid,
      name: `worker_${nextIndex}`,
      createdAt: new Date().toISOString(),
      running: false
    }
    this.items.push(item)
    await this.persist()
    return item
  }

  async renameWorker(uid: string, name: string): Promise<void> {
    await this.load()
    if (!name || !name.trim()) throw new Error('NAME_REQUIRED')
    if (this.items.some(i => i.name === name && i.uid !== uid)) throw new Error('NAME_NOT_UNIQUE')
    const item = this.items.find(i => i.uid === uid)
    if (!item) throw new Error('WORKER_NOT_FOUND')
    item.name = name
    await this.persist()
  }

  async deleteWorker(uid: string): Promise<void> {
    await this.load()
    this.items = this.items.filter(i => i.uid !== uid)
    await this.persist()
  }

  async markRunning(uid: string, running: boolean): Promise<void> {
    await this.load()
    const item = this.items.find(i => i.uid === uid)
    if (!item) throw new Error('WORKER_NOT_FOUND')
    item.running = running
    await this.persist()
  }

  async setPid(uid: string, pid: number | undefined | null): Promise<void> {
    await this.load()
    const item = this.items.find(i => i.uid === uid)
    if (!item) throw new Error('WORKER_NOT_FOUND')
    if (typeof pid === 'number' && pid > 0) item.pid = pid
    else delete (item as any).pid
    await this.persist()
  }

  async setLastError(uid: string, error: string | null): Promise<void> {
    await this.load()
    const item = this.items.find(i => i.uid === uid)
    if (!item) throw new Error('WORKER_NOT_FOUND')
    if (error && error.trim()) {
      item.lastError = error.trim()
      item.lastErrorAt = new Date().toISOString()
    } else {
      delete (item as any).lastError
      delete (item as any).lastErrorAt
    }
    await this.persist()
  }

  async clearLastError(uid: string): Promise<void> {
    await this.setLastError(uid, null)
  }

  // Clear all errors from all workers
  async clearAllErrors(): Promise<void> {
    await this.load()
    let changed = false
    for (const w of this.items) {
      if (w.lastError || w.lastErrorAt) {
        delete (w as any).lastError
        delete (w as any).lastErrorAt
        changed = true
      }
    }
    if (changed) await this.persist()
  }

  // Reset running flag for workers whose pid is not alive; clear pid
  async reapOrphans(): Promise<void> {
    await this.load()
    let changed = false
    for (const w of this.items) {
      if (!w.pid) continue
      try {
        process.kill(w.pid, 0)
        // process exists; do nothing
      } catch {
        if (w.running) { w.running = false; changed = true }
        delete (w as any).pid
        changed = true
      }
    }
    if (changed) await this.persist()
  }
}


