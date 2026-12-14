import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Clock3, Image, Pencil, Trash2 } from 'lucide-react'
import type { Entry } from '../types'

type Props = {
  entry: Entry
  onEdit: (entry: Entry) => void
  onDelete: (id: string) => void
  onPhotoClick: (photoUrl: string) => void
}

export default function TimelineItem({ entry, onEdit, onDelete, onPhotoClick }: Props) {
  const [confirming, setConfirming] = useState(false)
  const reduceMotion = useReducedMotion()
  const createdTime = new Date(entry.createdAt)
  const time = Number.isNaN(createdTime.getTime())
    ? ''
    : createdTime.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

  return (
    <motion.article
      layout
      className="timeline-item"
      initial={reduceMotion ? false : { opacity: 0, scale: 0.94, y: 8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={reduceMotion ? undefined : { opacity: 0, scale: 0.82, y: -8 }}
      transition={{ duration: reduceMotion ? 0 : 0.24 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
    >
      <div className="entry-card">
        {entry.photoUrl ? (
          <button type="button" className="entry-photo-button" onClick={() => onPhotoClick(entry.photoUrl!)} aria-label={`View photo for ${entry.message}`}>
            <img className="entry-photo" src={entry.photoUrl} alt="" />
            <span>View photo</span>
          </button>
        ) : (
          <div className="entry-photo-placeholder" aria-hidden="true"><Image size={20} /></div>
        )}
        <div className="entry-card-body">
          <div className="entry-actions">
            <button type="button" className="text-icon-button" onClick={() => onEdit(entry)} aria-label={`Edit ${entry.message}`}>
              <Pencil size={14} /><span>Edit</span>
            </button>
            {confirming ? (
              <button type="button" className="text-icon-button delete-confirm" onClick={() => onDelete(entry.id)}>
                <Trash2 size={14} /><span>Tap again to confirm</span>
              </button>
            ) : (
              <button type="button" className="text-icon-button" onClick={() => setConfirming(true)} aria-label={`Delete ${entry.message}`}>
                <Trash2 size={14} /><span>Delete</span>
              </button>
            )}
          </div>
          <h3 className="entry-message">{entry.message}</h3>
          {entry.note && <p className="entry-note">{entry.note}</p>}
          {time && <p className="entry-time"><Clock3 size={12} />{time}</p>}
        </div>
      </div>
    </motion.article>
  )
}
