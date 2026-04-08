/**
 * Date & Time Utilities
 * Centralized date/time operations for Mass Messages feature
 * All Moscow time calculations in one place
 */

import type { MassMessageSchedule } from '../types'
import type { NextRunInfo } from '../types'

// Moscow timezone offset (UTC+3, no DST)
const MOSCOW_OFFSET_HOURS = 3

/**
 * Get current time in Moscow timezone
 * Returns a Date object where the time values represent Moscow time
 */
export function getMoscowTime(): Date {
  const now = new Date()
  // getTime() already returns UTC timestamp, just add Moscow offset
  return new Date(now.getTime() + MOSCOW_OFFSET_HOURS * 3600000)
}

/**
 * Day of week mapping for schedule calculations
 */
const DAY_OF_WEEK_MAP: Record<string, number> = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
}

/**
 * Calculate next run time for a rule
 * Returns null if inputs are invalid
 */
export function calculateNextRun(
  schedule: MassMessageSchedule,
  time: string
): NextRunInfo | null {
  // Validate time format
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    return null
  }

  const [hours, minutes] = time.split(':').map(Number)
  if (isNaN(hours) || isNaN(minutes)) {
    return null
  }

  const nowMoscow = getMoscowTime()
  
  // Create target date/time in Moscow timezone
  // Build timestamp representing Moscow time (stored as shifted UTC)
  let target = new Date(Date.UTC(
    nowMoscow.getUTCFullYear(),
    nowMoscow.getUTCMonth(),
    nowMoscow.getUTCDate(),
    hours,
    minutes,
    0,
    0
  ))

  // Handle weekly schedule
  if (schedule.kind === 'weekly') {
    const targetDayOfWeek = DAY_OF_WEEK_MAP[schedule.day]
    if (typeof targetDayOfWeek !== 'number') {
      return null
    }

    const currentDayOfWeek = nowMoscow.getUTCDay()
    let daysUntilTarget = (targetDayOfWeek - currentDayOfWeek + 7) % 7

    // If it's the same day but time has passed, schedule for next week
    if (daysUntilTarget === 0 && target.getTime() <= nowMoscow.getTime()) {
      daysUntilTarget = 7
    }

    target.setUTCDate(target.getUTCDate() + daysUntilTarget)
  }
  // Handle daily schedule
  else {
    // If time has passed today, schedule for tomorrow
    if (target.getTime() <= nowMoscow.getTime()) {
      target.setUTCDate(target.getUTCDate() + 1)
    }
  }

  // Check if it's due now (within 1 minute window)
  const isDue = Math.abs(target.getTime() - nowMoscow.getTime()) < 60000

  // Format label
  const label = formatMoscowDateTime(target)

  return {
    timestamp: target,
    label,
    isDue,
  }
}

/**
 * Format a Date object as Moscow time string
 * Format: "DD.MM.YYYY HH:MM MSK"
 * Note: Input date has Moscow timestamp, use UTC methods to read Moscow values
 */
export function formatMoscowDateTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  
  // Date has Moscow offset in timestamp, use UTC methods to read the values
  return `${pad(date.getUTCDate())}.${pad(date.getUTCMonth() + 1)}.${date.getUTCFullYear()} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())} MSK`
}

/**
 * Validate time string format (HH:MM, 24h)
 */
export function isValidTimeFormat(time: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
}

/**
 * Calculate the earliest next run time from multiple rules
 * Returns null if no valid rules
 */
export function calculateTableNextRun(rules: Array<{ schedule: MassMessageSchedule; time: string }>): NextRunInfo | null {
  if (!rules || rules.length === 0) {
    return null
  }

  let earliestRun: NextRunInfo | null = null

  for (const rule of rules) {
    const nextRun = calculateNextRun(rule.schedule, rule.time)
    if (nextRun) {
      if (!earliestRun || nextRun.timestamp.getTime() < earliestRun.timestamp.getTime()) {
        earliestRun = nextRun
      }
    }
  }

  return earliestRun
}

