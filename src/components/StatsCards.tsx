import { useEffect, useRef, useState } from 'react'
import { motion, useInView, useReducedMotion } from 'framer-motion'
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
      initial={reduceMotion ? false : { opacity: 0, x: -18 }}
      whileInView={{ opacity: 1, x: 0 }}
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
          whileHover={reduceMotion ? undefined : { y: -4, rotateX: 1, scale: 1.01 }}
          style={{ transformPerspective: 800 }}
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
  const ref = useRef<HTMLParagraphElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  const [displayValue, setDisplayValue] = useState(reduceMotion ? value : 0)

  useEffect(() => {
    if (reduceMotion || !inView) return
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
  }, [inView, reduceMotion, value])

  return <p ref={ref} className="stat-value">{(reduceMotion ? value : displayValue).toLocaleString()}</p>
}
