import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { Entry } from '../types'
import { formatDate, toLocalDateString } from '../lib/dates'

type Props = {
  entries: Entry[]
  selectedDate: string | null
  pulseDate: string | null
  onSelectDate: (date: string) => void
}

const DAY_MS = 24 * 60 * 60 * 1000
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function levelFor(count: number): number {
  return count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4
}

export default function Heatmap({ entries, selectedDate, pulseDate, onSelectDate }: Props) {
  const reduceMotion = useReducedMotion()
  const scrollRef = useRef<HTMLDivElement>(null)
  const tooltipTimer = useRef<number | undefined>(undefined)
  const [now, setNow] = useState(() => new Date())
  const [tappedDate, setTappedDate] = useState<string | null>(null)
  const monthKey = `${now.getFullYear()}-${now.getMonth()}`
  const today = toLocalDateString(now)
  const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  const daysUntilNextMonth = Math.round((
    Date.UTC(now.getFullYear(), now.getMonth() + 1, 1)
    - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  ) / DAY_MS)
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const nextMonthLabel = nextMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const currentMonthLabel = thisMonth.toLocaleDateString(undefined, { month: 'long' })
  const monthProgress = now.getDate() / daysInMonth

  const counts = useMemo(() => {
    const result = new Map<string, number>()
    for (const entry of entries) result.set(entry.date, (result.get(entry.date) ?? 0) + 1)
    return result
  }, [entries])

  const startOfCurrentWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay())
  const yearStart = new Date(startOfCurrentWeek.getFullYear(), startOfCurrentWeek.getMonth(), startOfCurrentWeek.getDate() - 52 * 7)
  const weeks = Array.from({ length: 53 }, (_, weekIndex) =>
    Array.from({ length: 7 }, (_, dayIndex) =>
      toLocalDateString(new Date(yearStart.getFullYear(), yearStart.getMonth(), yearStart.getDate() + weekIndex * 7 + dayIndex)),
    ),
  )
  const monthLabels = weeks.flatMap((week, weekIndex) => {
    const date = week.find((value) => value.endsWith('-01')) ?? (weekIndex === 0 ? week[0] : null)
    if (!date) return []
    const monthDate = new Date(`${date}T00:00:00`)
    return [{
      index: weekIndex,
      label: monthDate.toLocaleDateString(undefined, { month: 'short' }),
    }]
  })

  useEffect(() => {
    const scrollToLatest = () => {
      if (scrollRef.current) scrollRef.current.scrollLeft = scrollRef.current.scrollWidth
    }
    scrollToLatest()
    window.addEventListener('resize', scrollToLatest)
    return () => window.removeEventListener('resize', scrollToLatest)
  }, [])

  useEffect(() => () => {
    if (tooltipTimer.current !== undefined) window.clearTimeout(tooltipTimer.current)
  }, [])

  useEffect(() => {
    const refresh = () => {
      const nextDate = new Date()
      setNow(nextDate)
    }
    let timer = 0
    const scheduleMidnight = () => {
      const nextMidnight = new Date()
      nextMidnight.setHours(24, 0, 0, 100)
      timer = window.setTimeout(() => {
        refresh()
        scheduleMidnight()
      }, Math.max(1000, nextMidnight.getTime() - Date.now()))
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    scheduleMidnight()
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  const renderDay = (date: string, index: number) => {
    const count = counts.get(date) ?? 0
    const future = date > today
    const tooltip = `${count} ${count === 1 ? 'win' : 'wins'} on ${formatDate(date, { month: 'short', day: 'numeric', year: 'numeric' })}`
    if (future) {
      return (
        <span key={date} className="heatmap-cell" aria-hidden="true">
          <span className="heatmap-day heatmap-future" data-level="0"><span className="heatmap-square" /></span>
        </span>
      )
    }
    return (
      <span className="heatmap-cell" key={date}>
        <motion.button
          type="button"
          className={`heatmap-day${selectedDate === date ? ' selected' : ''}${pulseDate === date ? ' pulse' : ''}${date === today ? ' today' : ''}${tappedDate === date ? ' tooltip-open' : ''}`}
          data-level={levelFor(count)}
          data-tooltip={tooltip}
          title={tooltip}
          aria-label={tooltip}
          aria-pressed={selectedDate === date}
          onClick={() => {
            setTappedDate(date)
            if (tooltipTimer.current !== undefined) window.clearTimeout(tooltipTimer.current)
            tooltipTimer.current = window.setTimeout(() => setTappedDate(null), 1800)
            onSelectDate(date)
          }}
          initial={reduceMotion ? false : { opacity: 0, scale: 0.55 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.18, delay: reduceMotion ? 0 : index * 0.006 }}
          whileHover={reduceMotion ? undefined : { scale: 1.28, zIndex: 2 }}
          whileTap={reduceMotion ? undefined : { scale: 0.92 }}
        >
          <span className="heatmap-square" />
        </motion.button>
      </span>
    )
  }

  const circumference = 2 * Math.PI * 12

  return (
    <motion.section
      id="heatmap"
      className="panel heatmap-panel"
      aria-labelledby="activity-title"
      initial={reduceMotion ? false : { opacity: 0, x: 18 }}
      whileInView={{ opacity: 1, x: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.08 }}
    >
      <div className="panel-heading heatmap-panel-heading">
        <div>
          <p className="eyebrow">YOUR WINS, DAY BY DAY</p>
          <h2 id="activity-title">Every little win adds up.</h2>
        </div>
        <div className="heatmap-heading-actions">
          <span className="activity-total">{entries.length.toLocaleString()} {entries.length === 1 ? 'win' : 'wins'}</span>
          <div className="countdown-chip" aria-live="polite">
            <svg className="countdown-ring" viewBox="0 0 28 28" aria-hidden="true">
              <circle className="countdown-ring-track" cx="14" cy="14" r="12" />
              <motion.circle
                className="countdown-ring-progress"
                cx="14"
                cy="14"
                r="12"
                transform="rotate(-90 14 14)"
                strokeDasharray={circumference}
                initial={reduceMotion ? false : { strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: circumference * (1 - monthProgress) }}
                transition={{ duration: reduceMotion ? 0 : 0.6 }}
              />
            </svg>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={monthKey}
                initial={reduceMotion ? false : { opacity: 0, y: 7, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -7, scale: 0.96 }}
                transition={{ duration: reduceMotion ? 0 : 0.2 }}
              >
                {daysUntilNextMonth === 1
                  ? `Last day of ${currentMonthLabel}!`
                  : `${daysUntilNextMonth} days until ${nextMonthLabel}`}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>
      </div>

      <div className="heatmap-scroll" ref={scrollRef}>
        <div className="heatmap-content">
          <div className="weekday-labels" aria-hidden="true">
            <span />
            {WEEKDAYS.map((day, index) => <span key={day}>{index % 2 === 1 ? day : ''}</span>)}
          </div>
          <div className="weeks-wrap">
            <div className="month-labels year-month-labels" aria-hidden="true">
              {monthLabels.map(({ index, label }) => (
                <span key={`${index}-${label}`} style={{ gridColumn: index + 1 }}>{label}</span>
              ))}
            </div>
            <div className="weeks-grid year-weeks-grid">
              {weeks.map((week, weekIndex) => (
                <div className="heatmap-week" key={weekIndex}>
                  {week.map((date, dayIndex) => renderDay(date, weekIndex * 7 + dayIndex))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {tappedDate && (
          <motion.div
            className="heatmap-tap-tooltip"
            role="status"
            initial={reduceMotion ? false : { opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 5 }}
            transition={{ duration: reduceMotion ? 0 : 0.16 }}
          >
            {counts.get(tappedDate) ?? 0} {(counts.get(tappedDate) ?? 0) === 1 ? 'win' : 'wins'} on {formatDate(tappedDate, { month: 'short', day: 'numeric', year: 'numeric' })}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="heatmap-footer">
        <span className="filter-hint">{selectedDate ? `Showing ${formatDate(selectedDate, { month: 'short', day: 'numeric' })} · click again to clear` : 'Click any past day to explore'}</span>
        <div className="legend" aria-label="Less to more wins">
          <span>Less to More</span>
          {[0, 1, 2, 3, 4].map((level) => <span className="legend-square" data-level={level} key={level} />)}
        </div>
      </div>
      <span className="sr-only">Today is {formatDate(today, { month: 'long', day: 'numeric', year: 'numeric' })}.</span>
    </motion.section>
  )
}
