import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Flame, Medal, Sparkles, Target } from 'lucide-react'
import type { AchievementStats } from '../lib/streaks'

type Props = { stats: AchievementStats }

const cards = [
  { key: 'total', label: 'Total wins', icon: Sparkles, color: 'mint' },
  { key: 'activeDays', label: 'Active days', icon: Target, color: 'blue' },
  { key: 'currentStreak', label: 'Current streak', icon: Flame, color: 'orange' },
  { key: 'longestStreak', label: 'Longest streak', icon: Medal, color: 'purple' },
] as const

export default function StatsCards({ stats }: Props) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.section
      id="stats"
      className="stats-grid"
      aria-label="Achievement statistics"
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: reduceMotion ? 0 : 0.4 }}
    >
      {cards.map(({ key, label, icon: Icon, color }, index) => (
        <motion.article
          className="stat-card"
          key={key}
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: reduceMotion ? 0 : 0.32, delay: reduceMotion ? 0 : index * 0.07 }}
        >
          <div className={`stat-icon ${color}${key === 'currentStreak' && stats.currentStreak > 0 ? ' streak-active' : ''}`}><Icon size={18} strokeWidth={2} /></div>
          <div>
            <AnimatedValue value={stats[key]} />
            <p className="stat-label">{label}</p>
          </div>
        </motion.article>
      ))}
    </motion.section>
  )
}

function AnimatedValue({ value }: { value: number }) {
  const reduceMotion = useReducedMotion()
  const [displayValue, setDisplayValue] = useState(reduceMotion ? value : 0)

  useEffect(() => {
    if (reduceMotion) {
      setDisplayValue(value)
      return
    }
    let frame = 0
    const start = performance.now()
    const duration = 850
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - (1 - progress) ** 3
      setDisplayValue(Math.round(value * eased))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [reduceMotion, value])

  return <p className="stat-value">{displayValue.toLocaleString()}</p>
}
