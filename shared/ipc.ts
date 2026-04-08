export const IPC = {
  APP_BOOTSTRAP: 'app/bootstrap',
  LICENSE_ACTIVATE: 'license/activate',
  ENV_READ: 'env/read',
  ENV_SAVE: 'env/save',
  CONFIGS_LIST: 'configs/list',
  WORKERS_LIST: 'workers/list',
  WORKERS_ADD: 'workers/add',
  WORKERS_UPDATE: 'workers/update',
  WORKERS_DELETE: 'workers/delete',
  WORKERS_START: 'workers/start',
  WORKERS_STOP: 'workers/stop',
  LOGS_OPEN: 'logs/open',
  UI_CONFIRM: 'ui/confirm',
  // Mass Messages
  MASS_MESSAGES_TABLES_LIST: 'mass-messages/tables/list',
  MASS_MESSAGES_TABLE_GET: 'mass-messages/tables/get',
  MASS_MESSAGES_TABLE_CREATE: 'mass-messages/tables/create',
  MASS_MESSAGES_TABLE_UPDATE: 'mass-messages/tables/update',
  MASS_MESSAGES_TABLE_DELETE: 'mass-messages/tables/delete',
  MASS_MESSAGES_TABLE_IMPORT: 'mass-messages/tables/import',
  MASS_MESSAGES_TABLE_EXPORT: 'mass-messages/tables/export',
  // Mass Messages Jobs
  MASS_MESSAGES_JOBS_NEXT: 'mass-messages/jobs/next',
  MASS_MESSAGES_JOBS_COMPLETE: 'mass-messages/jobs/complete',
  MASS_MESSAGES_JOBS_FAIL: 'mass-messages/jobs/fail',
  MASS_MESSAGES_JOBS_EXTEND: 'mass-messages/jobs/extend',
  // Mass Messages Cache
  MASS_MESSAGES_CACHE_ADD: 'mass-messages/cache/add',
  MASS_MESSAGES_CACHE_GET: 'mass-messages/cache/get',
  MASS_MESSAGES_CACHE_DELETE_FOR_WORKER: 'mass-messages/cache/delete-for-worker',
  // Onboarding
  ONBOARDING_CHECK: 'onboarding/check',
  ONBOARDING_COMPLETE: 'onboarding/complete',
  // Window Controls
  WINDOW_MINIMIZE: 'window/minimize',
  WINDOW_MAXIMIZE: 'window/maximize',
  WINDOW_CLOSE: 'window/close',
  WINDOW_IS_MAXIMIZED: 'window/is-maximized'
} as const

export type IpcChannel = typeof IPC[keyof typeof IPC]


