import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, ChevronLeft, ChevronRight, Pencil, Trash2, X } from 'lucide-react'
import type { TouchEvent } from 'react'
import type { Entry } from '../types'
import { dateFromString, formatTime } from '../lib/dates'

type Props = {
  entry: Entry
  entries: Entry[]
  onClose: () => void
  onEdit: (entry: Entry) => void
  onDelete: (id: string) => void
  onNavigate: (entry: Entry) => void
}

function photoDateTime(entry: Entry): string {
  const parts = new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).formatToParts(dateFromString(entry.date))
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((value) => value.type === type)?.value ?? ''
  const date = `${part('weekday')} · ${part('month')} ${part('day')}, ${part('year')}`
  const time = formatTime(entry.createdAt)
  return `${date}${time ? ` · ${time}` : ''}`.toUpperCase()
}

export default function PhotoModal({ entry, entries, onClose, onEdit, onDelete, onNavigate }: Props) {
  const reduceMotion = useReducedMotion()
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const photos = useMemo(() => {
    const sameDayPhotos = entries.filter((candidate) => candidate.date === entry.date && candidate.photoUrl)
    if (!sameDayPhotos.some((candidate) => candidate.id === entry.id)) sameDayPhotos.push(entry)
    return sameDayPhotos.sort((left, right) => {
      const leftTime = Date.parse(left.createdAt)
      const rightTime = Date.parse(right.createdAt)
      if (Number.isNaN(leftTime)) return Number.isNaN(rightTime) ? 0 : 1
      if (Number.isNaN(rightTime)) return -1
      return leftTime - rightTime
    })
  }, [entries, entry])
  const photoIndex = Math.max(0, photos.findIndex((photo) => photo.id === entry.id))
  const activeEntry = photos[photoIndex] ?? entry
  const confirming = confirmingId === activeEntry.id

  const navigate = useCallback((direction: -1 | 1) => {
    if (photos.length < 2) return
    onNavigate(photos[(photoIndex + direction + photos.length) % photos.length])
  }, [onNavigate, photoIndex, photos])

  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow
    const previousRootOverflow = document.documentElement.style.overflow
    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousBodyOverflow
      document.documentElement.style.overflow = previousRootOverflow
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      } else if (event.key === 'ArrowLeft' && photos.length > 1) {
        event.preventDefault()
        navigate(-1)
      } else if (event.key === 'ArrowRight' && photos.length > 1) {
        event.preventDefault()
        navigate(1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [navigate, onClose, photos.length])

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0]
    if (touch) touchStart.current = { x: touch.clientX, y: touch.clientY }
  }

  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current
    const touch = event.changedTouches[0]
    touchStart.current = null
    if (!start || !touch) return
    const deltaX = touch.clientX - start.x
    const deltaY = touch.clientY - start.y
    if (deltaY > 64 && Math.abs(deltaY) > Math.abs(deltaX) * 1.2) {
      onClose()
    } else if (Math.abs(deltaX) > 56 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
      navigate(deltaX < 0 ? 1 : -1)
    }
  }

  return (
    <motion.div
      className="modal-backdrop photo-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.18 }}
    >
      <button
        className="photo-close"
        type="button"
        onClick={onClose}
        aria-label="Close photo"
        title="Close photo"
      >
        <X size={21} />
      </button>
      <motion.div
        className="photo-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Achievement photo: ${activeEntry.message}`}
        onClick={(event) => event.stopPropagation()}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
        transition={{ duration: reduceMotion ? 0 : 0.22 }}
      >
        <div className="photo-image-stage">
          <motion.img
            key={activeEntry.id}
            src={activeEntry.photoUrl}
            alt={`Achievement: ${activeEntry.message}`}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
          />
          {photos.length > 1 && (
            <>
              <button
                type="button"
                className="photo-nav-button photo-nav-previous"
                onClick={() => navigate(-1)}
                aria-label="Previous photo"
                title="Previous photo"
              >
                <ChevronLeft size={22} />
              </button>
              <button
                type="button"
                className="photo-nav-button photo-nav-next"
                onClick={() => navigate(1)}
                aria-label="Next photo"
                title="Next photo"
              >
                <ChevronRight size={22} />
              </button>
            </>
          )}
        </div>
        <div className="photo-caption">
          <div className="photo-caption-heading">
            <h2 title={activeEntry.message}>{activeEntry.message}</h2>
            <div className="photo-caption-actions">
              <button
                type="button"
                className="photo-tool-button"
                onClick={() => onEdit(activeEntry)}
                aria-label={`Edit ${activeEntry.message}`}
                title="Edit win"
              >
                <Pencil size={16} />
              </button>
              {confirming ? (
                <button
                  type="button"
                  className="photo-tool-button photo-delete-confirm"
                  onClick={() => onDelete(activeEntry.id)}
                  aria-label={`Confirm delete ${activeEntry.message}`}
                  title="Confirm delete"
                >
                  <Check size={17} />
                </button>
              ) : (
                <button
                  type="button"
                  className="photo-tool-button"
                  onClick={() => setConfirmingId(activeEntry.id)}
                  aria-label={`Delete ${activeEntry.message}`}
                  title="Delete win"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          </div>
          <div className="photo-caption-meta">
            <span>{photoDateTime(activeEntry)}</span>
            {photos.length > 1 && <span aria-live="polite">{photoIndex + 1} / {photos.length}</span>}
          </div>
          {activeEntry.note && <p className="photo-caption-note">{activeEntry.note}</p>}
        </div>
      </motion.div>
    </motion.div>
  )
}
