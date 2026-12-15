import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { CalendarDays, Clock3, Pencil, Trash2, X } from 'lucide-react'
import type { Entry } from '../types'
import { formatDate, formatTime } from '../lib/dates'

type Props = {
  entry: Entry
  onClose: () => void
  onEdit: (entry: Entry) => void
  onDelete: (id: string) => void
}

export default function EntryModal({ entry, onClose, onEdit, onDelete }: Props) {
  const reduceMotion = useReducedMotion()
  const [confirming, setConfirming] = useState(false)
  const time = formatTime(entry.createdAt)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <motion.div
      className="modal-backdrop entry-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.18 }}
    >
      <motion.section
        className="entry-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="entry-modal-title"
        initial={reduceMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={reduceMotion ? undefined : { opacity: 0, scale: 0.97, y: 8 }}
        transition={{ duration: reduceMotion ? 0 : 0.22 }}
      >
        <div className="mobile-sheet-handle" aria-hidden="true"><span /></div>
        <div className="entry-modal-heading">
          <div className="entry-detail-meta">
            <span><CalendarDays size={14} />{formatDate(entry.date)}</span>
            {time && <span><Clock3 size={14} />{time}</span>}
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close win details">
            <X size={19} />
          </button>
        </div>
        {entry.photoUrl
          ? <img className="entry-detail-photo" src={entry.photoUrl} alt={`Photo for ${entry.message}`} />
          : <div className="entry-detail-photo entry-detail-photo-empty" aria-hidden="true" />}
        <h2 id="entry-modal-title">{entry.message}</h2>
        {entry.note && <p className="entry-detail-note">{entry.note}</p>}
        <div className="entry-modal-actions">
          <button type="button" className="button button-secondary" onClick={() => onEdit(entry)}>
            <Pencil size={15} /> Edit
          </button>
          {confirming ? (
            <button type="button" className="button button-danger" onClick={() => onDelete(entry.id)}>
              <Trash2 size={15} /> Confirm delete
            </button>
          ) : (
            <button type="button" className="button button-secondary" onClick={() => setConfirming(true)}>
              <Trash2 size={15} /> Delete
            </button>
          )}
        </div>
      </motion.section>
    </motion.div>
  )
}
