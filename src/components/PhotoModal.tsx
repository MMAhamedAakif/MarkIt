import { useEffect } from 'react'
import { X } from 'lucide-react'

type Props = { photoUrl: string; onClose: () => void }

export default function PhotoModal({ photoUrl, onClose }: Props) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  return (
    <div className="modal-backdrop photo-backdrop" role="presentation" onClick={onClose}>
      <div className="photo-modal" role="dialog" aria-modal="true" aria-label="Achievement photo" onClick={(event) => event.stopPropagation()}>
        <button className="icon-button photo-close" type="button" onClick={onClose} aria-label="Close photo">
          <X size={20} />
        </button>
        <img src={photoUrl} alt="Achievement" />
      </div>
    </div>
  )
}
