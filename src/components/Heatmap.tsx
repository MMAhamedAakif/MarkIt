import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, CalendarDays } from 'lucide-react'
import type { Entry } from '../types'
import { formatDate, toLocalDateString } from '../lib/dates'

type Props = {
  entries: Entry[]
  selectedDate: string | null
  pulseDate: string | null
  onSelectDate: (date: string) => void
  onSelectFuture: (date: string) => void
}

type Month = {
  year: number
  month: number
  key: string
  title: string
  weeks: Array<Array<string | null>>
  daysInMonth: number
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
function monthFor(date: Date): Month {
  const year = date.getFullYear()
  const month = date.getMonth()
  const firstDay = new Date(year, month, 1)
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const weekCount = Math.ceil((firstDay.getDay() + daysInMonth) / 7)
  const weeks = Array.from({ length: weekCount }, (_, weekIndex) =>
    Array.from({ length: 7 }, (_, dayIndex) => {
      const day = weekIndex * 7 + dayIndex - firstDay.getDay() + 1
      return day > 0 && day <= daysInMonth
        ? toLocalDateString(new Date(year, month, day))
        : null
    }),
  )

  return {
    year,
    month,
    key: `${year}-${String(month + 1).padStart(2, '0')}`,
    title: firstDay.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
    weeks,
    daysInMonth,
  }
}

function levelFor(count: number): number {
  return count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4
}

function monthEntries(month: Month, entries: Entry[], counts: Map<string, number>, today: string) {
  let activeDays = 0
  let wins = 0
  const activeDates = new Set<string>()
  for (const entry of entries) {
    if (entry.date.startsWith(`${month.key}-`) && entry.date <= today) {
      wins += 1
      if ((counts.get(entry.date) ?? 0) > 0 && !activeDates.has(entry.date)) {
        activeDates.add(entry.date)
        activeDays += 1
      }
    }
  }
  return { activeDays, wins }
}

export default function Heatmap({ entries, selectedDate, pulseDate, onSelectDate, onSelectFuture }: Props) {
  const reduceMotion = useReducedMotion()
  const [now, setNow] = useState(() => new Date())
  const [monthOffset, setMonthOffset] = useState(0)
  const [mode, setMode] = useState<'month' | 'year'>('month')
  const [slideDirection, setSlideDirection] = useState(1)
  const displayedMonthRef = useRef(`${now.getFullYear()}-${now.getMonth()}`)
  const today = toLocalDateString(now)
  const currentMonth = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
  const current = monthFor(currentMonth)
  const next = monthFor(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))

  const counts = useMemo(() => {
    const result = new Map<string, number>()
    for (const entry of entries) result.set(entry.date, (result.get(entry.date) ?? 0) + 1)
    return result
  }, [entries])

  useEffect(() => {
    const refresh = () => {
      const nextDate = new Date()
      const nextMonthKey = `${nextDate.getFullYear()}-${nextDate.getMonth()}`
      if (displayedMonthRef.current && nextMonthKey !== displayedMonthRef.current) {
        setSlideDirection(1)
        displayedMonthRef.current = nextMonthKey
      }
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

  const anchorYear = current.year
  const anchorMonth = current.month
  const endOfMonth = new Date(anchorYear, anchorMonth + 1, 0)
  const lastSunday = new Date(endOfMonth.getFullYear(), endOfMonth.getMonth(), endOfMonth.getDate() - endOfMonth.getDay())
  const yearStart = new Date(lastSunday.getFullYear(), lastSunday.getMonth(), lastSunday.getDate() - 51 * 7)
  const yearWeeks = Array.from({ length: 52 }, (_, weekIndex) =>
    Array.from({ length: 7 }, (_, dayIndex) =>
      toLocalDateString(new Date(yearStart.getFullYear(), yearStart.getMonth(), yearStart.getDate() + weekIndex * 7 + dayIndex)),
    ),
  )

  const navigate = (direction: number) => {
    setSlideDirection(direction)
    setMonthOffset((offset) => offset + direction)
  }

  const renderDay = (date: string, index: number, compact = false) => {
    const count = counts.get(date) ?? 0
    const future = date > today
    const tooltip = future
      ? `Upcoming · ${formatDate(date, { month: 'short', day: 'numeric', year: 'numeric' })}`
      : `${formatDate(date, { month: 'long', day: 'numeric', year: 'numeric' })}: ${count} ${count === 1 ? 'win' : 'wins'}`
    return (
      <motion.button
        key={date}
        type="button"
        className={`heatmap-day${selectedDate === date ? ' selected' : ''}${pulseDate === date ? ' pulse' : ''}${date === today ? ' today' : ''}${future ? ' future' : ''}`}
        data-level={future ? 0 : levelFor(count)}
        data-tooltip={tooltip}
        title={tooltip}
        aria-label={future ? `${tooltip}. Click to plan a win.` : tooltip}
        aria-pressed={selectedDate === date}
        onClick={() => future ? onSelectFuture(date) : onSelectDate(date)}
        initial={reduceMotion ? false : { opacity: 0, scale: 0.55 }}
        animate={{ opacity: future ? 0.58 : 1, scale: 1 }}
        transition={{ duration: reduceMotion ? 0 : 0.2, delay: reduceMotion ? 0 : (index % (compact ? 6 : 52)) * 0.008 }}
        whileHover={reduceMotion ? undefined : { scale: 1.28, zIndex: 2 }}
        whileTap={reduceMotion ? undefined : { scale: 0.92 }}
      />
    )
  }

  const renderMonth = (month: Month, position: number) => {
    const summary = monthEntries(month, entries, counts, today)
    const isCurrentMonth = month.key === `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const passedDays = isCurrentMonth ? now.getDate() : 0
    return (
      <motion.article
        className="heatmap-month"
        key={month.key}
        initial={reduceMotion ? false : { opacity: 0, x: position === 0 ? -18 : 18, y: 8 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.32 }}
        aria-label={month.title}
      >
        <div className="heatmap-month-heading">
          <div>
            <h3>{month.title}</h3>
            <p>{summary.activeDays} active {summary.activeDays === 1 ? 'day' : 'days'} · {summary.wins} {summary.wins === 1 ? 'win' : 'wins'}</p>
          </div>
          {isCurrentMonth && (
            <span className="month-progress-label">{passedDays}/{month.daysInMonth} days</span>
          )}
        </div>
        {isCurrentMonth && (
          <div className="month-progress" aria-label={`${passedDays} of ${month.daysInMonth} days passed`}>
            <span style={{ width: `${(passedDays / month.daysInMonth) * 100}%` }} />
          </div>
        )}
        <div className="month-calendar">
          <div className="weekday-labels" aria-hidden="true">
            {WEEKDAYS.map((day, index) => (
              <span key={day}>{index % 2 === 1 ? day : ''}</span>
            ))}
          </div>
          <div className="month-weeks">
            {month.weeks.map((week, weekIndex) => (
              <div className="heatmap-week" key={`${month.key}-${weekIndex}`}>
                {week.map((date, dayIndex) => date
                  ? renderDay(date, weekIndex * 7 + dayIndex, true)
                  : <span className="heatmap-empty" key={`${weekIndex}-${dayIndex}`} />)}
              </div>
            ))}
          </div>
        </div>
      </motion.article>
    )
  }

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
          <div className="heatmap-mode-toggle" role="group" aria-label="Heatmap view">
            <button type="button" className={mode === 'month' ? 'active' : ''} aria-pressed={mode === 'month'} onClick={() => setMode('month')}>Month</button>
            <button type="button" className={mode === 'year' ? 'active' : ''} aria-pressed={mode === 'year'} onClick={() => setMode('year')}>Year</button>
          </div>
        </div>
      </div>

      <div className="heatmap-navigation">
        <div>
          <button type="button" className="icon-button heatmap-nav-button" onClick={() => navigate(-1)} aria-label="Previous month"><ArrowLeft size={16} /></button>
          <button type="button" className="icon-button heatmap-nav-button" onClick={() => navigate(1)} aria-label="Next month"><ArrowRight size={16} /></button>
        </div>
        <button type="button" className="button button-secondary heatmap-today-button" onClick={() => { setSlideDirection(monthOffset < 0 ? 1 : -1); setMonthOffset(0) }}>
          <CalendarDays size={14} /> Today
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false} custom={slideDirection}>
        {mode === 'month' ? (
          <motion.div
            className="heatmap-months"
            key={`month-${current.key}`}
            custom={slideDirection}
            initial={reduceMotion ? false : { opacity: 0, x: slideDirection * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: slideDirection * -24 }}
            transition={{ duration: reduceMotion ? 0 : 0.24 }}
          >
            {renderMonth(current, 0)}
            {renderMonth(next, 1)}
          </motion.div>
        ) : (
          <motion.div
            className="heatmap-year-view"
            key={`year-${current.key}`}
            initial={reduceMotion ? false : { opacity: 0, x: slideDirection * 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, x: slideDirection * -20 }}
            transition={{ duration: reduceMotion ? 0 : 0.22 }}
          >
            <h3>{current.title}</h3>
            <div className="heatmap-content">
              <div className="weekday-labels year-weekdays" aria-hidden="true">
                {WEEKDAYS.map((day, index) => <span key={day}>{index % 2 === 1 ? day : ''}</span>)}
              </div>
              <div className="weeks-wrap">
                <div className="year-weeks-grid">
                  {yearWeeks.map((week, weekIndex) => (
                    <div className="heatmap-week" key={weekIndex}>
                      {week.map((date) => renderDay(date, weekIndex, false))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="heatmap-footer">
        <span className="filter-hint">{selectedDate ? `Showing ${formatDate(selectedDate, { month: 'short', day: 'numeric' })} · click a past day to jump` : 'Click a past day to explore or a future day to plan'}</span>
        <div className="legend" aria-label="Less to more wins">
          <span>Less to More</span>
          {[0, 1, 2, 3, 4].map((level) => <span className="legend-square" data-level={level} key={level} />)}
        </div>
      </div>
      <span className="sr-only">Today is {formatDate(toLocalDateString(now), { month: 'long', day: 'numeric', year: 'numeric' })}.</span>
    </motion.section>
  )
}
