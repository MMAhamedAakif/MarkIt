import { CalendarDays, CirclePlus } from 'lucide-react'
import type { Entry } from '../types'
import { formatDate } from '../lib/dates'
import TimelineItem from './TimelineItem'

type Props = {
  entries: Entry[]
  selectedDate: string | null
  onEdit: (entry: Entry) => void
  onDelete: (id: string) => void
  onPhotoClick: (photoUrl: string) => void
  onAdd: () => void
}

export default function Timeline({ entries, selectedDate, onEdit, onDelete, onPhotoClick, onAdd }: Props) {
  const groups = entries.reduce<Array<{ date: string; entries: Entry[] }>>((result, entry) => {
    const lastGroup = result[result.length - 1]
    if (lastGroup?.date === entry.date) lastGroup.entries.push(entry)
    else result.push({ date: entry.date, entries: [entry] })
    return result
  }, [])

  return (
    <section id="timeline" className="panel timeline-panel" aria-labelledby="timeline-title">
      <div className="panel-heading timeline-heading">
        <div>
          <p className="eyebrow">{selectedDate ? 'A DAY WORTH REMEMBERING' : 'YOUR STORY SO FAR'}</p>
          <h2 id="timeline-title">{selectedDate ? formatDate(selectedDate) : 'Recent wins'}</h2>
        </div>
        <button type="button" className="button button-secondary add-small" onClick={onAdd}>
          <CirclePlus size={16} /> Add a win
        </button>
      </div>

      {groups.length > 0 ? (
        <div className="timeline">
          {groups.map((group) => (
            <div className="timeline-group" key={group.date}>
              <div className="timeline-day-label">
                <CalendarDays size={15} />
                <span>{formatDate(group.date)}</span>
                <span className="day-count">{group.entries.length}</span>
              </div>
              {group.entries.map((entry) => (
                <TimelineItem
                  key={entry.id}
                  entry={entry}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onPhotoClick={onPhotoClick}
                />
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <div className="empty-icon"><CalendarDays size={23} /></div>
          <h3>{selectedDate ? 'No wins on this day yet' : 'Your story starts here'}</h3>
          <p>{selectedDate ? 'Choose another day or add a win for this date.' : 'Big or small, every win deserves a mark.'}</p>
          <button type="button" className="button button-primary" onClick={onAdd}>
            <CirclePlus size={17} /> Add your first win
          </button>
        </div>
      )}
    </section>
  )
}
