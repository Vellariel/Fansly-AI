/**
 * Mass Messages Screen - Constants
 * All magic numbers and configuration values in one place
 */

// Validation limits
export const LIMITS = {
  TABLE_NAME_MAX: 30,
  RULE_TEXT_MAX: 999,
  ALBUM_NAME_MAX: 30,
  PERMISSIONS_PRESET_MAX: 30,
  LIST_NAME_MAX: 30,
  FILE_NAME_MAX: 100,
  MAX_FILES_PER_RULE: 10,
  MAX_RULES_PER_TABLE: 200, // Increased limit for complex campaigns
} as const

// Time zones
export const TIMEZONES = [
  { value: 'Europe/Moscow', label: 'Moscow (UTC+3)', offset: 3 }
] as const

// Days of week for weekly schedule
export const WEEKDAYS = [
  { value: 'Monday', label: 'Monday', short: 'Mon' },
  { value: 'Tuesday', label: 'Tuesday', short: 'Tue' },
  { value: 'Wednesday', label: 'Wednesday', short: 'Wed' },
  { value: 'Thursday', label: 'Thursday', short: 'Thu' },
  { value: 'Friday', label: 'Friday', short: 'Fri' },
  { value: 'Saturday', label: 'Saturday', short: 'Sat' },
  { value: 'Sunday', label: 'Sunday', short: 'Sun' },
] as const

// Default values for new entities
export const DEFAULTS = {
  NEW_RULE: {
    schedule: { kind: 'daily' as const },
    time: '18:00',
    text: '',
    album: '',
    fileNames: [],
  },
  NEW_TABLE: {
    name: '',
    workerUid: '',
    includeFollowers: false,
    excludeOfflineUsers: false,
    includeLists: '',
    excludeLists: '',
    timeZone: 'Europe/Moscow' as const,
    rules: [],
    permissionsPreset: '',
    autoCleanup: false,
  },
} as const

// UI constants
export const UI = {
  TOAST_DURATION: 3000,
  CARD_MIN_WIDTH: 360,
  SIDEBAR_WIDTH: 320, // Оптимизировано для лучшей адаптивности (800px min)
  CONTENT_MAX_WIDTH: 1200,
} as const

// Messages
export const MESSAGES = {
  CONFIRM_DELETE_TABLE: 'Are you sure you want to delete this table? This action cannot be undone.',
  CONFIRM_DELETE_RULE: 'Delete this rule?',
  CONFIRM_DISCARD_CHANGES: 'You have unsaved changes. Discard them?',
  NO_TABLES: 'No tables yet',
  NO_TABLES_DESCRIPTION: 'Create your first table to schedule automated mass messages',
  NO_RULES: 'No rules defined',
  NO_RULES_DESCRIPTION: 'Add rules to define when and what messages should be sent',
  SAVE_SUCCESS: 'Saved successfully',
  DELETE_SUCCESS: 'Deleted successfully',
  IMPORT_SUCCESS: 'Imported successfully',
  VALIDATION_ERROR: 'Please fix the errors before saving',
} as const

// Regex patterns
export const PATTERNS = {
  TIME_24H: /^([01]\d|2[0-3]):[0-5]\d$/,
  FILE_NAME_INVALID_CHARS: /[/\\]/,
} as const

