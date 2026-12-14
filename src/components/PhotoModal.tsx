import { useEffect } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { X } from 'lucide-react'

type Props = { photoUrl: string; onClose: () => void }

export default function PhotoModal({ photoUrl, onClose }: Props) {
  const reduceMotion = useReducedMotion()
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
    <motion.div
      className="modal-backdrop photo-backdrop"
      role="presentation"
      onClick={onClose}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduceMotion ? undefined : { opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.18 }}
    >
      <motion.div
        className="photo-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Achievement photo"
        onClick={(event) => event.stopPropagation()}
        initial={reduceMotion ? false : { opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={reduceMotion ? undefined : { opacity: 0, scale: 0.96 }}
        transition={{ duration: reduceMotion ? 0 : 0.22 }}
      >
        <button className="icon-button photo-close" type="button" onClick={onClose} aria-label="Close photo">
          <X size={20} />
        </button>
        <img src={photoUrl} alt="Achievement" />
      </motion.div>
    </motion.div>
  )
}
