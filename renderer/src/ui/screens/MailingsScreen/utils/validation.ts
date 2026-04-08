/**
 * Validation Utilities
 * Zod schemas and validation helpers for Mass Messages
 */

import { z } from 'zod'
import { LIMITS, PATTERNS } from '../constants'

// Schedule schema
const scheduleSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('daily'),
  }),
  z.object({
    kind: z.literal('weekly'),
    day: z.enum([
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]),
  }),
])

// Mass message rule schema
export const massMessageRuleSchema = z.object({
  id: z.string().optional(),
  schedule: scheduleSchema,
  time: z
    .string()
    .regex(PATTERNS.TIME_24H, 'Time must be in HH:MM format (24-hour)'),
  text: z
    .string()
    .min(1, 'Message text is required')
    .max(LIMITS.RULE_TEXT_MAX, `Message text must be ${LIMITS.RULE_TEXT_MAX} characters or less`),
  album: z
    .string()
    .max(LIMITS.ALBUM_NAME_MAX, `Album name must be ${LIMITS.ALBUM_NAME_MAX} characters or less`),
  fileNames: z
    .array(
      z
        .string()
        .max(LIMITS.FILE_NAME_MAX, `File name must be ${LIMITS.FILE_NAME_MAX} characters or less`)
        .refine(
          (name: string) => !PATTERNS.FILE_NAME_INVALID_CHARS.test(name),
          'File name cannot contain slashes'
        )
    )
    .max(LIMITS.MAX_FILES_PER_RULE, `Maximum ${LIMITS.MAX_FILES_PER_RULE} files per rule`),
})

// Mass message table schema
export const massMessageTableSchema = z.object({
  id: z.string().optional(),
  name: z
    .string()
    .min(1, 'Table name is required')
    .max(LIMITS.TABLE_NAME_MAX, `Table name must be ${LIMITS.TABLE_NAME_MAX} characters or less`),
  workerUid: z.string().min(1, 'Worker is required'),
  includeFollowers: z.boolean(),
  excludeOfflineUsers: z.boolean(),
  includeLists: z
    .string()
    .max(LIMITS.LIST_NAME_MAX, `List name must be ${LIMITS.LIST_NAME_MAX} characters or less`),
  excludeLists: z
    .string()
    .max(LIMITS.LIST_NAME_MAX, `List name must be ${LIMITS.LIST_NAME_MAX} characters or less`),
  timeZone: z.literal('Europe/Moscow'),
  rules: z
    .array(massMessageRuleSchema)
    .min(1, 'At least one rule is required')
    .max(LIMITS.MAX_RULES_PER_TABLE, `Maximum ${LIMITS.MAX_RULES_PER_TABLE} rules per table`),
  permissionsPreset: z
    .string()
    .max(LIMITS.PERMISSIONS_PRESET_MAX, `Permissions preset must be ${LIMITS.PERMISSIONS_PRESET_MAX} characters or less`),
  autoCleanup: z.boolean(),
}).refine(
  (data) => data.includeFollowers || data.includeLists.trim().length > 0,
  {
    message: 'At least one audience must be selected: either Include Followers or Include Lists',
    path: ['audience'], // Custom error path for this validation
  }
)

export type MassMessageTableFormData = z.infer<typeof massMessageTableSchema>
export type MassMessageRuleFormData = z.infer<typeof massMessageRuleSchema>

