import { useEffect, useRef, useState, type FormEvent, type ChangeEvent } from 'react'
import { ImagePlus, LoaderCircle, X } from 'lucide-react'
import type { Entry } from '../types'
import { toLocalDateString } from '../lib/dates'

type Props = {
  open: boolean
  initialEntry: Entry | null
  onClose: () => void
  onSave: (entry: Entry) => Promise<void>
}

async function resizePhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, 900 / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  const context = canvas.getContext('2d')
  if (!context) {
    image.close()
    throw new Error('Your browser could not prepare this photo.')
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8))
  if (!blob) throw new Error('Your browser could not compress this photo.')
  return blob
}

export default function CommitForm({ open, initialEntry, onClose, onSave }: Props) {
  const [message, setMessage] = useState(initialEntry?.message ?? '')
  const [note, setNote] = useState(initialEntry?.note ?? '')
  const [date, setDate] = useState(() => initialEntry?.date ?? toLocalDateString(new Date()))
  const [photo, setPhoto] = useState<Blob | undefined>(initialEntry?.photo)
  const [removePhoto, setRemovePhoto] = useState(false)
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(() => initialEntry?.photoUrl ?? (initialEntry?.photo ? URL.createObjectURL(initialEntry.photo) : undefined))
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const previewUrlRef = useRef(photoPreview)

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose, saving])

  if (!open) return null

  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file to attach.')
      return
    }
    try {
      const resizedPhoto = await resizePhoto(file)
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
      const previewUrl = URL.createObjectURL(resizedPhoto)
      previewUrlRef.current = previewUrl
      setPhotoPreview(previewUrl)
      setPhoto(resizedPhoto)
      setRemovePhoto(false)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not process this photo.')
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!message.trim()) {
      setError('Add a short message for this win.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await onSave({
        id: initialEntry?.id ?? crypto.randomUUID(),
        date,
        message: message.trim(),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(!removePhoto && photo ? { photo } : {}),
        ...(!removePhoto && initialEntry?.photoPath ? { photoPath: initialEntry.photoPath } : {}),
        ...(removePhoto ? { removePhoto: true } : {}),
        createdAt: initialEntry?.createdAt ?? new Date().toISOString(),
      })
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this win.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onClose()
    }}>
      <section className="form-modal" role="dialog" aria-modal="true" aria-labelledby="form-title">
        <div className="form-modal-heading">
          <div>
            <p className="eyebrow">{initialEntry ? 'KEEP YOUR STORY UP TO DATE' : 'A MOMENT WORTH KEEPING'}</p>
            <h2 id="form-title">{initialEntry ? 'Edit your win' : 'Mark a win'}</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close form" disabled={saving}><X size={19} /></button>
        </div>
        <form className="commit-form" onSubmit={handleSubmit}>
          <label className="field-label" htmlFor="commit-message">What did you do?</label>
          <input
            id="commit-message"
            className="text-input"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Finished my first 5K"
            maxLength={140}
            autoFocus
            required
          />
          <div className="field-meta"><span>Keep it short and sweet</span><span>{message.length}/140</span></div>

          <label className="field-label" htmlFor="commit-note">Add a little context <span className="optional">(optional)</span></label>
          <textarea
            id="commit-note"
            className="text-input note-input"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="How did it feel? What helped you get there?"
            maxLength={2000}
            rows={4}
          />

          <label className="field-label" htmlFor="commit-date">When did it happen?</label>
          <input id="commit-date" className="text-input date-input" type="date" value={date} onChange={(event) => setDate(event.target.value)} required />

          <span className="field-label">Add a photo <span className="optional">(optional)</span></span>
          {photoPreview && !removePhoto ? (
            <div className="photo-preview-wrap">
              <img src={photoPreview} className="photo-preview" alt="Selected achievement" />
              <button type="button" className="photo-remove" onClick={() => {
                if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
                previewUrlRef.current = undefined
                setPhotoPreview(undefined)
                setPhoto(undefined)
                setRemovePhoto(true)
              }} aria-label="Remove photo"><X size={15} /></button>
            </div>
          ) : (
            <label className="photo-upload">
              <ImagePlus size={18} />
              <span>{removePhoto ? 'Add a different photo' : 'Choose a photo'}</span>
              <span className="photo-upload-hint">JPEG compressed · max 900px</span>
              <input type="file" accept="image/*" onChange={handlePhotoChange} />
            </label>
          )}

          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-actions">
            <button type="button" className="button button-secondary" onClick={onClose} disabled={saving}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? <LoaderCircle className="spin" size={17} /> : null}
              {saving ? 'Saving…' : initialEntry ? 'Save changes' : 'Save this win'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
