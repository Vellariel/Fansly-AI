/**
 * Mass Messages Screen - Type Definitions
 * Clean, strictly typed interfaces for the mass messages feature
 */

import type { MassMessageTable, MassMessageTableSummary, MassMessageRule, MassMessageSchedule } from '../../../shared/apiTypes'

// Re-export shared types
export type { MassMessageTable, MassMessageTableSummary, MassMessageRule, MassMessageSchedule }

// UI-specific types
export type ViewMode = 'list' | 'edit' | 'create'

export interface MassMessagesScreenState {
  mode: ViewMode
  selectedTableId: string | null
  hasUnsavedChanges: boolean
}

export interface WorkerOption {
  uid: string
  name: string
}

// Form-specific types (for editing)
export interface EditableMassMessageTable extends Omit<MassMessageTable, 'id' | 'createdAt' | 'updatedAt'> {
  id?: string
}

export interface NextRunInfo {
  timestamp: Date
  label: string
  isDue: boolean
}

// Validation error shape
export interface ValidationError {
  field: string
  message: string
  index?: number // For array fields like rules
}

// Toast notification
export interface ToastNotification {
  id: string
  type: 'success' | 'error' | 'info'
  message: string
  duration?: number
}

