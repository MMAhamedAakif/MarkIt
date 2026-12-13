import type { Entry } from '../types'
import { dateFromString, toLocalDateString } from './dates'

export type AchievementStats = {
  total: number
  activeDays: number
  currentStreak: number
  longestStreak: number
}

export function calculateStats(entries: Entry[], now = new Date()): AchievementStats {
  const activeDates = new Set(entries.map((entry) => entry.date))
  const sortedDates = [...activeDates].sort()
  const today = toLocalDateString(now)

  let currentStreak = 0
  let cursor = dateFromString(today)
  if (!activeDates.has(today)) {
    cursor.setDate(cursor.getDate() - 1)
  }
  while (activeDates.has(toLocalDateString(cursor))) {
    currentStreak += 1
    cursor.setDate(cursor.getDate() - 1)
  }

  let longestStreak = 0
  let streak = 0
  let previous: Date | undefined
  for (const value of sortedDates) {
    const date = dateFromString(value)
    if (previous) {
      const expected = new Date(previous)
      expected.setDate(expected.getDate() + 1)
      streak = toLocalDateString(expected) === value ? streak + 1 : 1
    } else {
      streak = 1
    }
    longestStreak = Math.max(longestStreak, streak)
    previous = date
  }

  return {
    total: entries.length,
    activeDays: activeDates.size,
    currentStreak,
    longestStreak,
  }
}
