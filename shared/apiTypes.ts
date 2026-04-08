export type AttachmentType = 'photo' | 'video' | 'gif' | 'audio'

export interface ChatMessage {
  author: 'user' | 'assistant'
  text: string
  attachments: { type: AttachmentType }[]
  // Optional reference to a quoted/replied message that this message responds to
  replyTo?: {
    author: 'user' | 'assistant'
    text: string
    attachments: { type: AttachmentType }[]
  }
}

export interface GatewayRequestBody {
  chat_id: string
  profile_id: string
  config_id?: string
  messages: ChatMessage[]
}

export interface GatewayResponseBody {
  reply: string
  actions: {
    send_photo: boolean,
    warmup_started: boolean,
    dialog_completed: boolean,
    block_user: boolean
  }
}


// Mass Messages types
export type MassMessageTimeZone = 'Europe/Moscow'

export type MassMessageSchedule =
  | { kind: 'daily' }
  | { kind: 'weekly', day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday' }

export interface MassMessageRule {
  id: string
  schedule: MassMessageSchedule
  time: string // HH:mm (24h)
  text: string // <= 999 chars (validated in UI)
  album: string // <= 30 chars
  fileNames: string[] // up to 10
}

export interface MassMessageTable {
  id: string
  name: string // <= 30
  workerUid: string
  includeFollowers: boolean
  excludeOfflineUsers: boolean
  includeLists: string // <= 30
  excludeLists: string // <= 30
  timeZone: MassMessageTimeZone
  rules: MassMessageRule[]
  createdAt: string
  updatedAt: string
  // Media permissions preset name to apply during upload (empty string if not set)
  permissionsPreset: string
  // Auto-cleanup: delete old mass messages before sending new ones (worker stops on deletion error)
  autoCleanup: boolean
}

export interface MassMessageTableSummary {
  id: string
  name: string
  workerUid: string
  timeZone: MassMessageTimeZone
  rulesCount: number
  updatedAt: string
  nextRun: string | null // ISO timestamp in UTC of the next scheduled run, or null if no valid rules
}

// Jobs (queue)
export type MassMessageJobStatus = 'scheduled' | 'running' | 'success' | 'failed'
export interface MassMessageJob {
  id: string
  tableId: string
  ruleId: string
  workerUid: string
  plannedAtUtc: string
  status: MassMessageJobStatus
  leasedUntilUtc?: string | null
  startedAt?: string | null
  finishedAt?: string | null
  error?: string | null
}

// Cache entry for sent mass messages
export interface MassMessageCacheEntry {
  workerUid: string
  id: string
  tableId: string
  ruleId: string
  text: string // Message text - used to find and delete on Fansly
  sentAt: string // ISO timestamp
  metadata?: {
    album?: string
    fileNames?: string[]
  }
}


