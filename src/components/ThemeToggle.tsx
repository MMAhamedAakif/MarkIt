import { Moon, Sun } from 'lucide-react'
import type { Theme } from '../types'

type Props = { theme: Theme; onToggle: () => void }

export default function ThemeToggle({ theme, onToggle }: Props) {
  const nextTheme = theme === 'dark' ? 'light' : 'dark'
  return (
    <button className="icon-button theme-toggle" type="button" onClick={onToggle} aria-label={`Switch to ${nextTheme} mode`} title={`Switch to ${nextTheme} mode`}>
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}
