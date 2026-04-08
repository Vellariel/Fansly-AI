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
import type { MassMessageJob, MassMessageJobStatus } from '../shared/apiTypes'

function nowIso(): string { return new Date().toISOString() }
function generateId(): string { return randomBytes(8).toString('hex') }
async function pathExists(p: string): Promise<boolean> { try { await fsp.access(p); return true } catch { return false } }
async function ensureDir(dir: string): Promise<void> { await fsp.mkdir(dir, { recursive: true }) }

export class JobsStore {
  private filePath: string
  private state: { jobs: MassMessageJob[] } | null = null
  constructor(baseDir: string) {
    this.filePath = path.join(baseDir, 'mass-messages-jobs.json')
  }
  private async load(): Promise<void> {
    if (this.state) return
    const exists = await pathExists(this.filePath)
    if (!exists) { this.state = { jobs: [] }; await this.persist(); return }
    try {
      const content = await fsp.readFile(this.filePath, 'utf8')
      this.state = JSON.parse(content || '{"jobs":[]}')
      if (!this.state || !Array.isArray((this.state as any).jobs)) this.state = { jobs: [] }
    } catch { this.state = { jobs: [] }; await this.persist() }
  }
  private async persist(): Promise<void> {
    await ensureDir(path.dirname(this.filePath))
    const tmp = this.filePath + '.tmp'
    await fsp.writeFile(tmp, JSON.stringify(this.state || { jobs: [] }, null, 2), 'utf8')
    await fsp.rename(tmp, this.filePath)
  }
  // Create job if not exists (by ruleId+plannedAt)
  async upsertScheduled(tableId: string, ruleId: string, workerUid: string, plannedAtUtc: string): Promise<MassMessageJob> {
    await this.load()
    const key = (j: MassMessageJob) => j.tableId === tableId && j.ruleId === ruleId && j.plannedAtUtc === plannedAtUtc
    const found = this.state!.jobs.find(key)
    if (found) return found
    const job: MassMessageJob = { id: generateId(), tableId, ruleId, workerUid, plannedAtUtc, status: 'scheduled' }
    this.state!.jobs.push(job)
    await this.persist()
    return job
  }
  // Lease next due job for worker
  // maxAgeMs: 10 minutes to allow sequential execution of multiple jobs scheduled at same time
  async leaseNext(workerUid: string, now: Date, leaseMs: number = 120000, maxAgeMs: number = 10 * 60 * 1000): Promise<MassMessageJob | null> {
    await this.load()
    // pick scheduled where plannedAt <= now and not leased or lease expired
    const nowIsoStr = now.toISOString()
    const nowMs = now.getTime()
    let candidate: MassMessageJob | null = null
    for (const j of this.state!.jobs) {
      if (j.workerUid !== workerUid) continue
      if (j.status !== 'scheduled') continue
      if (j.plannedAtUtc > nowIsoStr) continue
      // Skip jobs older than TTL (10 minutes by default for sequential execution)
      const plannedMs = new Date(j.plannedAtUtc).getTime()
      const ageMs = nowMs - plannedMs
      if (ageMs > maxAgeMs) continue
      const leaseExpired = !j.leasedUntilUtc || j.leasedUntilUtc < nowIsoStr
      if (!leaseExpired) continue
      if (!candidate || j.plannedAtUtc < candidate.plannedAtUtc) candidate = j
    }
    if (!candidate) return null
    candidate.status = 'running'
    candidate.startedAt = nowIsoStr
    candidate.leasedUntilUtc = new Date(now.getTime() + leaseMs).toISOString()
    await this.persist()
    return candidate
  }
  // Peek next due job without leasing
  async peekNext(workerUid: string, now: Date, maxAgeMs: number = 10 * 60 * 1000): Promise<MassMessageJob | null> {
    await this.load()
    const nowIsoStr = now.toISOString()
    const nowMs = now.getTime()
    let candidate: MassMessageJob | null = null
    for (const j of this.state!.jobs) {
      if (j.workerUid !== workerUid) continue
      if (j.status !== 'scheduled') continue
      if (j.plannedAtUtc > nowIsoStr) continue
      // Skip jobs older than TTL (same logic as leaseNext)
      const plannedMs = new Date(j.plannedAtUtc).getTime()
      const ageMs = nowMs - plannedMs
      if (ageMs > maxAgeMs) continue
      if (!candidate || j.plannedAtUtc < candidate.plannedAtUtc) candidate = j
    }
    return candidate
  }
  async complete(jobId: string): Promise<void> {
    await this.load()
    const j = this.state!.jobs.find(x => x.id === jobId)
    if (!j) throw new Error('JOB_NOT_FOUND')
    j.status = 'success'
    j.finishedAt = nowIso()
    await this.persist()
  }
  async fail(jobId: string, error: string): Promise<void> {
    await this.load()
    const j = this.state!.jobs.find(x => x.id === jobId)
    if (!j) throw new Error('JOB_NOT_FOUND')
    j.status = 'failed'
    j.error = error
    j.finishedAt = nowIso()
    await this.persist()
  }

  async extendLease(jobId: string, workerUid: string, now: Date, extendMs: number, maxLeaseMs: number = 10 * 60 * 1000): Promise<void> {
    await this.load()
    const j = this.state!.jobs.find(x => x.id === jobId)
    if (!j) throw new Error('JOB_NOT_FOUND')
    if (j.status !== 'running') throw new Error('JOB_NOT_RUNNING')
    if (j.workerUid !== workerUid) throw new Error('WORKER_MISMATCH')
    const base = j.leasedUntilUtc && j.leasedUntilUtc > now.toISOString() ? new Date(j.leasedUntilUtc).getTime() : now.getTime()
    const nextLease = new Date(base + Math.max(1, extendMs)).toISOString()
    // Cap max lease relative to start time to avoid infinite locks
    if (j.startedAt) {
      const started = new Date(j.startedAt).getTime()
      if (new Date(nextLease).getTime() - started > maxLeaseMs) {
        j.leasedUntilUtc = new Date(started + maxLeaseMs).toISOString()
      } else {
        j.leasedUntilUtc = nextLease
      }
    } else {
      j.leasedUntilUtc = nextLease
    }
    await this.persist()
  }

  async prune(maxPerStatus: number = 1000): Promise<void> {
    await this.load()
    const completed = this.state!.jobs.filter(j => j.status === 'success').sort((a, b) => (b.finishedAt || '').localeCompare(a.finishedAt || ''))
    const failed = this.state!.jobs.filter(j => j.status === 'failed').sort((a, b) => (b.finishedAt || '').localeCompare(a.finishedAt || ''))
    const other = this.state!.jobs.filter(j => j.status === 'scheduled' || j.status === 'running')
    const keepCompleted = completed.slice(0, Math.max(0, maxPerStatus))
    const keepFailed = failed.slice(0, Math.max(0, maxPerStatus))
    this.state!.jobs = [...other, ...keepCompleted, ...keepFailed]
    await this.persist()
  }

  // Requeue jobs that are stuck in running with expired lease
  // Only requeue if job is still within TTL window (otherwise it will be immediately deleted by deleteExpiredScheduled)
  async requeueExpiredRunning(now: Date, maxAgeMs: number = 10 * 60 * 1000): Promise<void> {
    await this.load()
    const nowIsoStr = now.toISOString()
    const nowMs = now.getTime()
    let changed = false
    for (const j of this.state!.jobs) {
      if (j.status !== 'running') continue
      if (j.leasedUntilUtc && j.leasedUntilUtc < nowIsoStr) {
        // Check if job is still within TTL window before requeueing
        const plannedMs = new Date(j.plannedAtUtc).getTime()
        const ageMs = nowMs - plannedMs
        if (ageMs <= maxAgeMs) {
          // Still valid, requeue it
          j.status = 'scheduled'
          j.leasedUntilUtc = null
          j.startedAt = null
          changed = true
        }
        // If too old (ageMs > maxAgeMs), leave it as 'running' - it will be cleaned up by deleteExpiredScheduled
        // which handles both 'scheduled' and 'running' jobs that are too old
      }
    }
    if (changed) await this.persist()
  }

  // Delete expired scheduled/running jobs (older than TTL from plannedAtUtc)
  // This prevents accumulation of stale jobs when worker is not running or stuck
  // 10 minutes allows sequential execution of 2-3 jobs scheduled at same time
  async deleteExpiredScheduled(now: Date, ttlMs: number = 10 * 60 * 1000): Promise<void> {
    await this.load()
    const nowMs = now.getTime()
    const before = this.state!.jobs.length
    this.state!.jobs = this.state!.jobs.filter(j => {
      // Keep completed/failed jobs (handled by prune())
      if (j.status === 'success' || j.status === 'failed') return true
      // For scheduled/running jobs, check age
      if (j.status === 'scheduled' || j.status === 'running') {
        const plannedMs = new Date(j.plannedAtUtc).getTime()
        const ageMs = nowMs - plannedMs
        // Keep if within TTL window (delete if too old)
        return ageMs <= ttlMs
      }
      return true
    })
    if (this.state!.jobs.length !== before) await this.persist()
  }

  // Reconcile after table update: retarget worker for scheduled jobs and drop jobs for removed rules
  async reconcileForTable(tableId: string, validRuleIds: string[], newWorkerUid: string): Promise<void> {
    await this.load()
    const valid = new Set(validRuleIds || [])
    let changed = false
    this.state!.jobs = this.state!.jobs.filter(j => {
      if (j.tableId !== tableId) return true
      if (j.status !== 'scheduled') return true // do not touch running/finished here
      if (!valid.has(j.ruleId)) { changed = true; return false }
      if (j.workerUid !== newWorkerUid) { j.workerUid = newWorkerUid; changed = true }
      return true
    })
    if (changed) await this.persist()
  }

  // Delete all jobs for a table (used on table delete). Optionally drop legacy jobs by ruleIds.
  async deleteByTable(tableId: string, ruleIds?: string[]): Promise<void> {
    await this.load()
    const legacyRuleSet = new Set(ruleIds || [])
    const next = this.state!.jobs.filter(j => {
      if (j.tableId === tableId) return false
      // legacy cleanup: if job has no tableId but belongs to removed rule, drop it
      if (!(j as any).tableId && legacyRuleSet.size && legacyRuleSet.has(j.ruleId)) return false
      return true
    })
    if (next.length !== this.state!.jobs.length) {
      this.state!.jobs = next
      await this.persist()
    }
  }
}


