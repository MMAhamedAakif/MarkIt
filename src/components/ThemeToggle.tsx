import { motion, useReducedMotion } from 'framer-motion'
import { Moon, Sun } from 'lucide-react'
import type { Theme } from '../types'

type Props = { theme: Theme; onToggle: () => void }

export default function ThemeToggle({ theme, onToggle }: Props) {
  const nextTheme = theme === 'dark' ? 'light' : 'dark'
  const reduceMotion = useReducedMotion()
  return (
    <button className="icon-button theme-toggle" type="button" onClick={onToggle} aria-label={`Switch to ${nextTheme} mode`} title={`Switch to ${nextTheme} mode`}>
      <motion.span
        className="theme-toggle-icon"
        animate={{ rotate: theme === 'dark' ? 180 : 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.35 }}
      >
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </motion.span>
    </button>
  )
}
