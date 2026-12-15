import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { CalendarDays, CirclePlus } from 'lucide-react'
import type { Entry } from '../types'
import { dateFromString, formatDate, toLocalDateString } from '../lib/dates'
import TimelineItem from './TimelineItem'

type Props = {
  entries: Entry[]
  selectedDate: string | null
  onEdit: (entry: Entry) => void
  onDelete: (id: string) => void
  onView: (entry: Entry) => void
  onPhotoClick: (photoUrl: string) => void
  onAdd: () => void
}

function dateLabel(date: string): string {
  const parts = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).formatToParts(dateFromString(date))
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((value) => value.type === type)?.value ?? ''
  return `${part('weekday')} · ${part('month')} ${part('day')}, ${part('year')}`.toUpperCase()
}

function DateRow({
  date,
  entries,
  selected,
  today = false,
  onEdit,
  onDelete,
  onView,
  onPhotoClick,
  onAdd,
}: {
  date: string
  entries: Entry[]
  selected: boolean
  today?: boolean
  onEdit: Props['onEdit']
  onDelete: Props['onDelete']
  onView: Props['onView']
  onPhotoClick: Props['onPhotoClick']
  onAdd: Props['onAdd']
}) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      id={`date-row-${date}`}
      className={`timeline-group${today ? ' today-row' : ''}${selected ? ' selected-row' : ''}`}
      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: reduceMotion ? 0 : 0.3 }}
      aria-current={selected ? 'date' : undefined}
    >
      <div className="timeline-day-label">
        <CalendarDays size={15} aria-hidden="true" />
        <span className="timeline-date-text">{dateLabel(date)}</span>
        <span className="day-count">{entries.length} {entries.length === 1 ? 'win' : 'wins'}</span>
      </div>
      <div className="date-row-scroll">
        <AnimatePresence initial={false}>
          {entries.map((entry) => (
            <TimelineItem
              key={entry.id}
              entry={entry}
              onView={onView}
              onEdit={onEdit}
              onDelete={onDelete}
              onPhotoClick={onPhotoClick}
            />
          ))}
        </AnimatePresence>
        {!entries.length && (
          <div className={`today-empty-card${today ? '' : ' other-date-empty'}`}>
            <CalendarDays size={18} />
            <span>{today ? 'Nothing marked today. Mark your first win.' : 'No wins marked this day yet.'}</span>
          </div>
        )}
        {today && (
          <button type="button" className="today-add-card" onClick={onAdd}>
            <CirclePlus size={19} /><span>+ Add</span>
          </button>
        )}
      </div>
    </motion.div>
  )
}

export default function Timeline({ entries, selectedDate, onEdit, onDelete, onView, onPhotoClick, onAdd }: Props) {
  const [today] = useState(() => toLocalDateString(new Date()))
  const reduceMotion = useReducedMotion()
  const grouped = new Map<string, Entry[]>()
  for (const entry of entries) {
    const sameDayEntries = grouped.get(entry.date)
    if (sameDayEntries) sameDayEntries.push(entry)
    else grouped.set(entry.date, [entry])
  }
  for (const dayEntries of grouped.values()) {
    dayEntries.sort((left, right) => {
      const leftTime = Date.parse(left.createdAt)
      const rightTime = Date.parse(right.createdAt)
      if (Number.isNaN(leftTime)) return Number.isNaN(rightTime) ? 0 : 1
      if (Number.isNaN(rightTime)) return -1
      return leftTime - rightTime
    })
  }
  if (selectedDate && !grouped.has(selectedDate) && selectedDate !== today) grouped.set(selectedDate, [])
  const historicalGroups = [...grouped.entries()]
    .filter(([date]) => date !== today)
    .sort(([left], [right]) => right.localeCompare(left))

  useEffect(() => {
    if (!selectedDate) return
    document.getElementById(`date-row-${selectedDate}`)?.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'center',
    })
  }, [selectedDate, reduceMotion])

  return (
    <motion.section
      id="timeline"
      className="panel timeline-panel"
      aria-labelledby="timeline-title"
      initial={reduceMotion ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.08 }}
      transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.12 }}
    >
      <div className="panel-heading timeline-heading">
        <div>
          <p className="eyebrow">{selectedDate ? 'A DAY WORTH REMEMBERING' : 'YOUR STORY SO FAR'}</p>
          <h2 id="timeline-title">Your wins</h2>
        </div>
        <button type="button" className="button button-secondary add-small" onClick={onAdd}>
          <CirclePlus size={16} /> Add a win
        </button>
      </div>

      <div className="today-section">
        <div className="today-section-heading">
          <div><p className="eyebrow">START HERE</p><h3>Today&apos;s wins</h3></div>
          <span>{formatDate(today, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
        </div>
        <DateRow
          date={today}
          entries={grouped.get(today) ?? []}
          selected={selectedDate === today}
          today
          onEdit={onEdit}
          onDelete={onDelete}
          onView={onView}
          onPhotoClick={onPhotoClick}
          onAdd={onAdd}
        />
      </div>

      <div className="timeline-history">
        <div className="timeline-history-heading">
          <h3>Timeline</h3>
          <span>{historicalGroups.length ? 'One row per day' : 'Your earlier wins will appear here'}</span>
        </div>
        {historicalGroups.map(([date, groupEntries]) => (
          <DateRow
            key={date}
            date={date}
            entries={groupEntries}
            selected={selectedDate === date}
            onEdit={onEdit}
            onDelete={onDelete}
            onView={onView}
            onPhotoClick={onPhotoClick}
            onAdd={onAdd}
          />
        ))}
      </div>
    </motion.section>
  )
}
