import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

type Props = { photo: Blob; onClose: () => void }

export default function PhotoModal({ photo, onClose }: Props) {
  const [source] = useState(() => URL.createObjectURL(photo))

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      URL.revokeObjectURL(source)
    }
  }, [onClose, source])

  return (
    <div className="modal-backdrop photo-backdrop" role="presentation" onClick={onClose}>
      <div className="photo-modal" role="dialog" aria-modal="true" aria-label="Achievement photo" onClick={(event) => event.stopPropagation()}>
        <button className="icon-button photo-close" type="button" onClick={onClose} aria-label="Close photo">
          <X size={20} />
        </button>
        <img src={source} alt="Achievement" />
      </div>
    </div>
  )
}
