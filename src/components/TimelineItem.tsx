import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Clock3, Image, Pencil, Trash2 } from 'lucide-react'
import type { Entry } from '../types'
import { formatTime } from '../lib/dates'

type Props = {
  entry: Entry
  onView: (entry: Entry) => void
  onEdit: (entry: Entry) => void
  onDelete: (id: string) => void
  onPhotoClick: (photoUrl: string) => void
}

export default function TimelineItem({ entry, onView, onEdit, onDelete, onPhotoClick }: Props) {
  const [confirming, setConfirming] = useState(false)
  const reduceMotion = useReducedMotion()
  const time = formatTime(entry.createdAt)

  return (
    <motion.article
      layout
      className="timeline-item"
      role="group"
      tabIndex={0}
      aria-label={`Open full details for ${entry.message}`}
      onClick={() => onView(entry)}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return
        event.preventDefault()
        onView(entry)
      }}
      exit={reduceMotion ? undefined : { opacity: 0, scale: 0.82, y: -8 }}
      transition={{ duration: reduceMotion ? 0 : 0.24 }}
      whileHover={reduceMotion ? undefined : { y: -4, rotateX: 1.5, rotateY: -1.5 }}
      style={{ transformPerspective: 800 }}
    >
      <div className="entry-card">
        <div className="entry-card-top">
          {time
            ? <span className="entry-time"><Clock3 size={12} />{time}</span>
            : <span className="entry-time entry-time-empty" />}
          <div className="entry-actions">
            <button
              type="button"
              className="text-icon-button"
              onClick={(event) => { event.stopPropagation(); onEdit(entry) }}
              aria-label={`Edit ${entry.message}`}
              title="Edit"
            >
              <Pencil size={15} /><span>Edit</span>
            </button>
            {confirming ? (
              <button
                type="button"
                className="text-icon-button delete-confirm"
                onClick={(event) => { event.stopPropagation(); onDelete(entry.id) }}
                aria-label={`Confirm delete ${entry.message}`}
                title="Tap again to confirm delete"
              >
                <Trash2 size={15} /><span>Confirm?</span>
              </button>
            ) : (
              <button
                type="button"
                className="text-icon-button"
                onClick={(event) => { event.stopPropagation(); setConfirming(true) }}
                aria-label={`Delete ${entry.message}`}
                title="Delete"
              >
                <Trash2 size={15} /><span>Delete</span>
              </button>
            )}
          </div>
        </div>
        {entry.photoUrl ? (
          <button
            type="button"
            className="entry-photo-button"
            onClick={(event) => { event.stopPropagation(); onPhotoClick(entry.photoUrl!) }}
            aria-label={`Enlarge photo for ${entry.message}`}
            title="View photo"
          >
            <img className="entry-photo" src={entry.photoUrl} alt="" />
          </button>
        ) : (
          <div className="entry-photo-placeholder" aria-hidden="true"><Image size={20} /></div>
        )}
        <div className="entry-card-body">
          <h3 className="entry-message" title={entry.message}>{entry.message}</h3>
          {entry.note && <p className="entry-note">{entry.note}</p>}
        </div>
      </div>
    </motion.article>
  )
}
