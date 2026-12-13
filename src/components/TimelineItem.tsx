import { useEffect, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import type { Entry } from '../types'
import { formatDate } from '../lib/dates'

type Props = {
  entry: Entry
  onEdit: (entry: Entry) => void
  onDelete: (id: string) => void
  onPhotoClick: (photo: Blob) => void
}

export default function TimelineItem({ entry, onEdit, onDelete, onPhotoClick }: Props) {
  const [confirming, setConfirming] = useState(false)
  const [photoUrl, setPhotoUrl] = useState<string>()

  useEffect(() => {
    if (!entry.photo) {
      setPhotoUrl(undefined)
      return
    }
    const url = URL.createObjectURL(entry.photo)
    setPhotoUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [entry.photo])

  return (
    <article className="timeline-item">
      <div className="timeline-dot" aria-hidden="true" />
      <div className="entry-card">
        <div className="entry-topline">
          <div className="entry-date">{formatDate(entry.date, { month: 'short', day: 'numeric' })}</div>
          <div className="entry-actions">
            <button type="button" className="text-icon-button" onClick={() => onEdit(entry)} aria-label={`Edit ${entry.message}`}>
              <Pencil size={14} /><span>Edit</span>
            </button>
            {confirming ? (
              <button type="button" className="text-icon-button delete-confirm" onClick={() => onDelete(entry.id)}>
                <Trash2 size={14} /><span>Tap again to delete</span>
              </button>
            ) : (
              <button type="button" className="text-icon-button" onClick={() => setConfirming(true)} aria-label={`Delete ${entry.message}`}>
                <Trash2 size={14} /><span>Delete</span>
              </button>
            )}
          </div>
        </div>
        <h3 className="entry-message">{entry.message}</h3>
        {entry.note && <p className="entry-note">{entry.note}</p>}
        {entry.photo && photoUrl && (
          <button type="button" className="entry-photo-button" onClick={() => onPhotoClick(entry.photo!)} aria-label="View achievement photo">
            <img className="entry-photo" src={photoUrl} alt="" />
            <span>View photo</span>
          </button>
        )}
      </div>
    </article>
  )
}
