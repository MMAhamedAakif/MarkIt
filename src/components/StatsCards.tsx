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
  return (
    <section id="stats" className="stats-grid" aria-label="Achievement statistics">
      {cards.map(({ key, label, icon: Icon, color }) => (
        <article className="stat-card" key={key}>
          <div className={`stat-icon ${color}`}><Icon size={18} strokeWidth={2} /></div>
          <div>
            <p className="stat-value">{stats[key].toLocaleString()}</p>
            <p className="stat-label">{label}</p>
          </div>
        </article>
      ))}
    </section>
  )
}
