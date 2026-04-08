import { contextBridge, ipcRenderer } from 'electron'
import type { ApiBridge } from '../types/api'
import type { MassMessageJob, MassMessageCacheEntry } from '../shared/apiTypes'
import { IPC } from '../shared/ipc'
import type { MassMessageTable, MassMessageTableSummary } from '../shared/apiTypes'

const api: ApiBridge = {
  bootstrap: () => ipcRenderer.invoke(IPC.APP_BOOTSTRAP),
  activateLicense: (key: string) => ipcRenderer.invoke(IPC.LICENSE_ACTIVATE, key),
  readEnv: (k: string) => ipcRenderer.invoke(IPC.ENV_READ, k),
  saveEnv: (k: string, v: string) => ipcRenderer.invoke(IPC.ENV_SAVE, k, v),
  configs: {
    list: () => ipcRenderer.invoke(IPC.CONFIGS_LIST)
  },
  workers: {
    list: () => ipcRenderer.invoke(IPC.WORKERS_LIST),
    add: () => ipcRenderer.invoke(IPC.WORKERS_ADD),
    update: (payload: { uid: string, name?: string, profileId?: string, configId?: string }) => ipcRenderer.invoke(IPC.WORKERS_UPDATE, payload),
    remove: (uid: string) => ipcRenderer.invoke(IPC.WORKERS_DELETE, uid),
    start: (uid: string) => ipcRenderer.invoke(IPC.WORKERS_START, uid),
    stop: (uid: string) => ipcRenderer.invoke(IPC.WORKERS_STOP, uid),
    openLog: (uid: string) => ipcRenderer.invoke(IPC.LOGS_OPEN, uid)
  },
  massMessages: {
    listTables: (): Promise<MassMessageTableSummary[]> => ipcRenderer.invoke(IPC.MASS_MESSAGES_TABLES_LIST),
    getTable: (id: string): Promise<MassMessageTable | null> => ipcRenderer.invoke(IPC.MASS_MESSAGES_TABLE_GET, id),
    createTable: (input: Omit<MassMessageTable, 'id' | 'createdAt' | 'updatedAt'>): Promise<MassMessageTable> => ipcRenderer.invoke(IPC.MASS_MESSAGES_TABLE_CREATE, input),
    updateTable: (id: string, patch: Partial<MassMessageTable>): Promise<MassMessageTable> => ipcRenderer.invoke(IPC.MASS_MESSAGES_TABLE_UPDATE, id, patch),
    deleteTable: (id: string): Promise<{ ok: true }> => ipcRenderer.invoke(IPC.MASS_MESSAGES_TABLE_DELETE, id),
    importTable: (payload: any): Promise<MassMessageTable> => ipcRenderer.invoke(IPC.MASS_MESSAGES_TABLE_IMPORT, payload),
    exportTable: (id: string): Promise<MassMessageTable> => ipcRenderer.invoke(IPC.MASS_MESSAGES_TABLE_EXPORT, id),
    jobs: {
      next: (workerUid: string): Promise<MassMessageJob | null> => ipcRenderer.invoke(IPC.MASS_MESSAGES_JOBS_NEXT, workerUid),
      complete: (jobId: string): Promise<{ ok: true }> => ipcRenderer.invoke(IPC.MASS_MESSAGES_JOBS_COMPLETE, jobId),
      fail: (jobId: string, error: string): Promise<{ ok: true }> => ipcRenderer.invoke(IPC.MASS_MESSAGES_JOBS_FAIL, jobId, error),
      extend: (jobId: string, workerUid: string, extendMs: number): Promise<{ ok: true }> => ipcRenderer.invoke(IPC.MASS_MESSAGES_JOBS_EXTEND, jobId, workerUid, extendMs)
    },
    cache: {
      add: (payload: { workerUid: string, tableId: string, ruleId: string, text: string, metadata?: any }): Promise<MassMessageCacheEntry> => ipcRenderer.invoke(IPC.MASS_MESSAGES_CACHE_ADD, payload),
      get: (workerUid: string, limit?: number): Promise<MassMessageCacheEntry[]> => ipcRenderer.invoke(IPC.MASS_MESSAGES_CACHE_GET, workerUid, limit),
      deleteForWorker: (workerUid: string): Promise<{ ok: true }> => ipcRenderer.invoke(IPC.MASS_MESSAGES_CACHE_DELETE_FOR_WORKER, workerUid)
    }
  },
  onboarding: {
    check: (): Promise<{ completed: boolean }> => ipcRenderer.invoke(IPC.ONBOARDING_CHECK),
    complete: (): Promise<{ ok: true }> => ipcRenderer.invoke(IPC.ONBOARDING_COMPLETE)
  },
  window: {
    minimize: (): Promise<void> => ipcRenderer.invoke(IPC.WINDOW_MINIMIZE),
    maximize: (): Promise<void> => ipcRenderer.invoke(IPC.WINDOW_MAXIMIZE),
    close: (): Promise<void> => ipcRenderer.invoke(IPC.WINDOW_CLOSE),
    isMaximized: (): Promise<boolean> => ipcRenderer.invoke(IPC.WINDOW_IS_MAXIMIZED)
  },
  uiConfirm: (message: string) => ipcRenderer.invoke(IPC.UI_CONFIRM, message)
}

contextBridge.exposeInMainWorld('api', api)

declare global {
  interface Window { api: ApiBridge }
}


