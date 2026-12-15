import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { Entry } from '../types'
import { formatDate, toLocalDateString } from '../lib/dates'
import { getSupabaseClient } from '../lib/supabase'

type Props = {
  entries: Entry[]
  selectedDate: string | null
  pulseDate: string | null
  onSelectDate: (date: string) => void
}

const DAY_MS = 24 * 60 * 60 * 1000
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const TASK_STORAGE_KEY = 'mark-heatmap-tasks'

type Task = {
  text: string
  done: boolean
}

function getInitialTasks(): Task[] {
  try {
    const saved = JSON.parse(localStorage.getItem(TASK_STORAGE_KEY) ?? 'null')
    if (Array.isArray(saved)) {
      return Array.from({ length: 4 }, (_, index) => ({
        text: typeof saved[index]?.text === 'string' ? saved[index].text : '',
        done: Boolean(saved[index]?.done),
      }))
    }
  } catch {
    // Keep four empty tasks if saved data is invalid.
  }
  return Array.from({ length: 4 }, () => ({ text: '', done: false }))
}

function levelFor(count: number): number {
  return count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4
}

export default function Heatmap({ entries, selectedDate, pulseDate, onSelectDate }: Props) {
  const reduceMotion = useReducedMotion()
  const scrollRef = useRef<HTMLDivElement>(null)
  const tooltipTimer = useRef<number | undefined>(undefined)
  const taskSaveTimer = useRef<number | undefined>(undefined)
  const [now, setNow] = useState(() => new Date())
  const [tappedDate, setTappedDate] = useState<string | null>(null)
  const [tasks, setTasks] = useState<Task[]>(getInitialTasks)
  const [syncingTasks, setSyncingTasks] = useState(false)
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
  const firstMonth = new Date(now.getFullYear(), now.getMonth() - 6, 1)
  const firstMonthDay = toLocalDateString(firstMonth)
  const lastMonthDay = toLocalDateString(new Date(now.getFullYear(), now.getMonth() + 1, 0))

  const counts = useMemo(() => {
    const result = new Map<string, number>()
    for (const entry of entries) result.set(entry.date, (result.get(entry.date) ?? 0) + 1)
    return result
  }, [entries])

  const gridStart = new Date(firstMonth.getFullYear(), firstMonth.getMonth(), 1 - firstMonth.getDay())
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  const gridEnd = new Date(
    lastDay.getFullYear(),
    lastDay.getMonth(),
    lastDay.getDate() + 6 - lastDay.getDay(),
  )
  const weekCount = Math.floor((
    Date.UTC(gridEnd.getFullYear(), gridEnd.getMonth(), gridEnd.getDate())
    - Date.UTC(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate())
  ) / (DAY_MS * 7)) + 1
  const weeks = Array.from({ length: weekCount }, (_, weekIndex) =>
    Array.from({ length: 7 }, (_, dayIndex) => {
      const date = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + weekIndex * 7 + dayIndex,
      )
      const dateString = toLocalDateString(date)
      return dateString >= firstMonthDay && dateString <= lastMonthDay ? dateString : null
    }),
  )
  const todayWeekIndex = weeks.findIndex((week) => week.includes(today))
  const monthLabels = Array.from({ length: 7 }, (_, monthIndex) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 6 + monthIndex, 1)
    const previousDate = new Date(date.getFullYear(), date.getMonth() - 1, 1)
    const yearChanged = monthIndex === 0
      ? date.getFullYear() !== now.getFullYear()
      : date.getFullYear() !== previousDate.getFullYear()
    const weekIndex = Math.floor((
      Date.UTC(date.getFullYear(), date.getMonth(), 1)
      - Date.UTC(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate())
    ) / (DAY_MS * 7))
    const label = date.toLocaleDateString(undefined, { month: 'short' })
      + (yearChanged ? ` ${date.getFullYear()}` : '')
    return { weekIndex, label }
  })

  useEffect(() => {
    const scrollToToday = () => {
      const scroll = scrollRef.current
      const todayWeek = scroll?.querySelector<HTMLElement>(`[data-week-index="${todayWeekIndex}"]`)
      if (!scroll || !todayWeek || scroll.scrollWidth <= scroll.clientWidth) {
        if (scroll) scroll.scrollLeft = 0
        return
      }
      const scrollLeft = scroll.scrollLeft + todayWeek.getBoundingClientRect().left - scroll.getBoundingClientRect().left
      scroll.scrollLeft = Math.max(0, Math.min(
        scrollLeft - scroll.clientWidth * 0.55,
        scroll.scrollWidth - scroll.clientWidth,
      ))
    }
    const frame = window.requestAnimationFrame(scrollToToday)
    const rolloverTimer = window.setTimeout(scrollToToday, 260)
    window.addEventListener('resize', scrollToToday)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(rolloverTimer)
      window.removeEventListener('resize', scrollToToday)
    }
  }, [monthKey, today, todayWeekIndex])

  useEffect(() => () => {
    if (tooltipTimer.current !== undefined) window.clearTimeout(tooltipTimer.current)
    if (taskSaveTimer.current !== undefined) window.clearTimeout(taskSaveTimer.current)
  }, [])

  useEffect(() => {
    const supabase = getSupabaseClient()
    let active = true

    const loadTasks = async () => {
      const { data, error } = await supabase.auth.getUser()
      if (!active || error || !data.user) return
      const saved = data.user.user_metadata.mark_tasks
      if (!Array.isArray(saved)) return
      const synced = Array.from({ length: 4 }, (_, index) => ({
        text: typeof saved[index]?.text === 'string' ? saved[index].text : '',
        done: Boolean(saved[index]?.done),
      }))
      setTasks(synced)
      localStorage.setItem(TASK_STORAGE_KEY, JSON.stringify(synced))
    }

    void loadTasks()
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'USER_UPDATED' || event === 'SIGNED_IN') void loadTasks()
    })
    const syncTimer = window.setInterval(() => void loadTasks(), 5000)

    return () => {
      active = false
      window.clearInterval(syncTimer)
      subscription.unsubscribe()
    }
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

  const updateTask = (index: number, update: Partial<Task>) => {
    setTasks((current) => {
      const next = current.map((task, taskIndex) =>
        taskIndex === index ? { ...task, ...update } : task,
      )
      localStorage.setItem(TASK_STORAGE_KEY, JSON.stringify(next))
      if (taskSaveTimer.current !== undefined) window.clearTimeout(taskSaveTimer.current)
      setSyncingTasks(true)
      taskSaveTimer.current = window.setTimeout(async () => {
        try {
          const { error } = await getSupabaseClient().auth.updateUser({
            data: { mark_tasks: next },
          })
          if (error) throw error
        } catch {
          // The browser cache remains available if cloud sync fails.
        } finally {
          setSyncingTasks(false)
        }
      }, 450)
      return next
    })
  }

  const renderDay = (date: string | null, index: number) => {
    if (!date) {
      return <span key={`blank-${index}`} className="heatmap-cell heatmap-blank" aria-hidden="true" />
    }
    const count = counts.get(date) ?? 0
    const future = date > today
    const formattedDate = formatDate(date, { month: 'short', day: 'numeric', year: 'numeric' })
    const tooltip = future ? `Upcoming · ${formattedDate}` : `${count} ${count === 1 ? 'win' : 'wins'} on ${formattedDate}`
    return (
      <span className="heatmap-cell" key={date}>
        <motion.button
          type="button"
          className={`heatmap-day${future ? ' heatmap-future' : ''}${selectedDate === date ? ' selected' : ''}${pulseDate === date ? ' pulse' : ''}${date === today ? ' today' : ''}${tappedDate === date ? ' tooltip-open' : ''}`}
          data-level={levelFor(count)}
          data-date={date}
          data-tooltip={tooltip}
          title={tooltip}
          aria-label={tooltip}
          aria-pressed={future ? undefined : selectedDate === date}
          onClick={() => {
            setTappedDate(date)
            if (tooltipTimer.current !== undefined) window.clearTimeout(tooltipTimer.current)
            tooltipTimer.current = window.setTimeout(() => setTappedDate(null), 1800)
            if (!future) onSelectDate(date)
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

      <div className="heatmap-body">
        <div className="heatmap-main">
          <div className="heatmap-scroll" ref={scrollRef}>
            <AnimatePresence initial={false} mode="wait">
              <motion.div
                className="heatmap-content"
                key={monthKey}
                initial={reduceMotion ? false : { opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, x: -16 }}
                transition={{ duration: reduceMotion ? 0 : 0.22 }}
              >
                <div className="weekday-labels" aria-hidden="true">
                  <span />
                  {WEEKDAYS.map((day, index) => <span key={day}>{index % 2 === 1 ? day : ''}</span>)}
                </div>
                <div className="weeks-wrap">
                  <div
                    className="month-labels year-month-labels"
                    aria-hidden="true"
                    style={{ gridTemplateColumns: `repeat(${weekCount}, var(--heatmap-cell-size))` }}
                  >
                    {monthLabels.map(({ weekIndex, label }) => (
                      <span
                        className="month-year-label"
                        key={`${weekIndex}-${label}`}
                        style={{ gridColumn: weekIndex + 1 }}
                      >
                        {label}
                      </span>
                    ))}
                    <span
                      className="today-column-tick"
                      style={{ gridColumn: todayWeekIndex + 1 }}
                      aria-hidden="true"
                    />
                  </div>
                  <div
                    className="weeks-grid year-weeks-grid"
                    style={{ gridTemplateColumns: `repeat(${weekCount}, var(--heatmap-cell-size))` }}
                  >
                    {weeks.map((week, weekIndex) => (
                      <div
                        className={`heatmap-week${weekIndex === todayWeekIndex ? ' today-week' : ''}`}
                        data-week-index={weekIndex}
                        key={weekIndex}
                      >
                        {week.map((date, dayIndex) => renderDay(date, weekIndex * 7 + dayIndex))}
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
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
                {tappedDate > today
                  ? `Upcoming · ${formatDate(tappedDate, { month: 'short', day: 'numeric', year: 'numeric' })}`
                  : `${counts.get(tappedDate) ?? 0} ${(counts.get(tappedDate) ?? 0) === 1 ? 'win' : 'wins'} on ${formatDate(tappedDate, { month: 'short', day: 'numeric', year: 'numeric' })}`}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="heatmap-footer">
            <span className="filter-hint">{selectedDate ? `Showing ${formatDate(selectedDate, { month: 'short', day: 'numeric' })} · click again to clear` : 'Click any past day to explore'}</span>
            <div className="legend" aria-label="Less to more wins and upcoming days">
              <span>Less to More</span>
              {[0, 1, 2, 3, 4].map((level) => <span className="legend-square" data-level={level} key={level} />)}
              <span className="legend-upcoming">
                <span className="legend-square legend-upcoming-square" aria-hidden="true" />
                Upcoming
              </span>
            </div>
          </div>
        </div>

        <aside className="task-reminder" aria-label="Four tasks to remember">
          <div className="task-reminder-heading">
            <p className="eyebrow">QUICK LIST</p>
            <h3>Tasks <span className="task-sync-status" aria-live="polite">{syncingTasks ? 'Syncing...' : 'Synced'}</span></h3>
          </div>
          <div className="task-list">
            {tasks.map((task, index) => (
              <label className={`task-row${task.done ? ' task-done' : ''}`} key={index}>
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={(event) => updateTask(index, { done: event.target.checked })}
                  aria-label={`Mark task ${index + 1} complete`}
                />
                <input
                  className="task-text"
                  type="text"
                  value={task.text}
                  maxLength={80}
                  onChange={(event) => updateTask(index, { text: event.target.value })}
                  placeholder={`Task ${index + 1}`}
                  aria-label={`Task ${index + 1}`}
                />
              </label>
            ))}
          </div>
        </aside>
      </div>
      <span className="sr-only">Today is {formatDate(today, { month: 'long', day: 'numeric', year: 'numeric' })}.</span>
    </motion.section>
  )
}
