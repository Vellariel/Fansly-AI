import type { MassMessageTable, MassMessageTableSummary, MassMessageJob, MassMessageCacheEntry } from '../shared/apiTypes'

export interface ApiBridge {
  bootstrap(): Promise<{ hasLicense: boolean }>
  activateLicense(key: string): Promise<{ session_id: string }>
  readEnv(key: string): Promise<string | null>
  saveEnv(key: string, value: string): Promise<{ ok: true }>
  configs: {
    list(): Promise<Array<{ id: string, name: string, model: string }>>
  }
  workers: {
    list(): Promise<Array<{ uid: string, name: string, createdAt: string, running: boolean, stopped?: boolean, profileId?: string, lastError?: string, lastErrorAt?: string, configId?: string }>>
    add(): Promise<{ uid: string, name: string, createdAt: string, running: boolean }>
    update(payload: { uid: string, name?: string, profileId?: string, configId?: string }): Promise<{ ok: true }>
    remove(uid: string): Promise<{ ok: true }>
    start(uid: string): Promise<{ ok: true }>
    stop(uid: string): Promise<{ ok: true }>
    openLog(uid: string): Promise<{ ok: true }>
  }
  massMessages: {
    listTables(): Promise<MassMessageTableSummary[]>
    getTable(id: string): Promise<MassMessageTable | null>
    createTable(input: Omit<MassMessageTable, 'id' | 'createdAt' | 'updatedAt'>): Promise<MassMessageTable>
    updateTable(id: string, patch: Partial<MassMessageTable>): Promise<MassMessageTable>
    deleteTable(id: string): Promise<{ ok: true }>
    importTable(payload: any): Promise<MassMessageTable>
    exportTable(id: string): Promise<MassMessageTable>
    jobs: {
      next(workerUid: string): Promise<MassMessageJob | null>
      complete(jobId: string): Promise<{ ok: true }>
      fail(jobId: string, error: string): Promise<{ ok: true }>
      extend(jobId: string, workerUid: string, extendMs: number): Promise<{ ok: true }>
    }
    cache: {
      add(payload: { tableId: string, ruleId: string, text: string, metadata?: any }): Promise<MassMessageCacheEntry>
      get(tableId: string, limit?: number): Promise<MassMessageCacheEntry[]>
      deleteForTable(tableId: string): Promise<{ ok: true }>
    }
  }
  onboarding: {
    check(): Promise<{ completed: boolean }>
    complete(): Promise<{ ok: true }>
  }
  window: {
    minimize(): Promise<void>
    maximize(): Promise<void>
    close(): Promise<void>
    isMaximized(): Promise<boolean>
  }
  uiConfirm?(message: string): Promise<{ ok: boolean }>
}

