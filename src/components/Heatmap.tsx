import { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import type { Entry } from '../types'
import { dateFromString, formatDate, toLocalDateString } from '../lib/dates'

type Props = {
  entries: Entry[]
  selectedDate: string | null
  pulseDate: string | null
  onSelectDate: (date: string) => void
}

const DAY_MS = 24 * 60 * 60 * 1000

export default function Heatmap({ entries, selectedDate, pulseDate, onSelectDate }: Props) {
  const reduceMotion = useReducedMotion()
  const [calendar] = useState(() => {
    const now = new Date()
    const today = toLocalDateString(now)
    const thisSunday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay())
    const start = new Date(thisSunday.getTime() - 51 * 7 * DAY_MS)
    const weeks: string[][] = []

    for (let week = 0; week < 52; week += 1) {
      const days: string[] = []
      for (let day = 0; day < 7; day += 1) {
        const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + week * 7 + day)
        const key = toLocalDateString(date)
        days.push(key <= today ? key : '')
      }
      weeks.push(days)
    }
    return { weeks, today }
  })
  const { weeks, today } = calendar
  const counts = useMemo(() => {
    const result = new Map<string, number>()
    for (const entry of entries) result.set(entry.date, (result.get(entry.date) ?? 0) + 1)
    return result
  }, [entries])

  const levelFor = (count: number) => count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4
  const monthLabels = weeks.map((week, index) => {
    const firstDay = week.find(Boolean)
    if (!firstDay) return null
    const date = dateFromString(firstDay)
    const previousDate = index > 0 ? weeks[index - 1].find(Boolean) : undefined
    return !previousDate || date.getMonth() !== dateFromString(previousDate).getMonth()
      ? { index, label: date.toLocaleDateString(undefined, { month: 'short' }) }
      : null
  })

  return (
    <motion.section
      id="heatmap"
      className="panel heatmap-panel"
      aria-labelledby="activity-title"
      initial={reduceMotion ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.08 }}
    >
      <div className="panel-heading">
        <div>
          <p className="eyebrow">YOUR YEAR AT A GLANCE</p>
          <h2 id="activity-title">Every little win adds up.</h2>
        </div>
        <span className="activity-total">{entries.length.toLocaleString()} {entries.length === 1 ? 'win' : 'wins'}</span>
      </div>
      <div className="heatmap-scroll">
        <div className="heatmap-content">
          <div className="weekday-labels" aria-hidden="true">
            <span />
            <span>Mon</span>
            <span />
            <span>Wed</span>
            <span />
            <span>Fri</span>
            <span />
          </div>
          <div className="weeks-wrap">
            <div className="month-labels" aria-hidden="true">
              {monthLabels.filter((month) => month !== null).map((month) => (
                <span key={month.index} style={{ gridColumn: month.index + 1 }}>{month.label}</span>
              ))}
            </div>
            <div className="weeks-grid">
              {weeks.map((week, weekIndex) => (
                <div className="heatmap-week" key={weekIndex}>
                  {week.map((date, dayIndex) => {
                    if (!date) return <span className="heatmap-empty" key={dayIndex} />
                    const count = counts.get(date) ?? 0
                    const tooltip = `${formatDate(date, { month: 'long', day: 'numeric', year: 'numeric' })}: ${count} ${count === 1 ? 'win' : 'wins'}`
                    return (
                      <motion.button
                        key={date}
                        type="button"
                        className={`heatmap-day${selectedDate === date ? ' selected' : ''}${pulseDate === date ? ' pulse' : ''}`}
                        data-level={levelFor(count)}
                        data-tooltip={tooltip}
                        title={tooltip}
                        aria-label={tooltip}
                        aria-pressed={selectedDate === date}
                        onClick={() => onSelectDate(date)}
                        initial={reduceMotion ? false : { opacity: 0, scale: 0.45 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: reduceMotion ? 0 : 0.18, delay: reduceMotion ? 0 : weekIndex * 0.006 + dayIndex * 0.004 }}
                        whileHover={reduceMotion ? undefined : { scale: 1.35 }}
                        whileTap={reduceMotion ? undefined : { scale: 0.9 }}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="heatmap-footer">
        <span className="filter-hint">{selectedDate ? `Showing ${formatDate(selectedDate, { month: 'short', day: 'numeric' })} · click again to clear` : 'Click any day to explore'}</span>
        <div className="legend" aria-label="Less to more wins">
          <span>Less to More</span>
          {[0, 1, 2, 3, 4].map((level) => <span className="legend-square" data-level={level} key={level} />)}
        </div>
      </div>
      <span className="sr-only">Today is {formatDate(today, { month: 'long', day: 'numeric', year: 'numeric' })}.</span>
    </motion.section>
  )
}
