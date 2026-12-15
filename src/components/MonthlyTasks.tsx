import { useState, type FormEvent } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'

type Task = {
  id: string
  text: string
}

type StoredTasks = {
  tasks: Task[]
  completedByMonth: Record<string, string[]>
}

type Props = {
  userId: string
}

const MAX_TASKS = 5

function monthKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export default function MonthlyTasks({ userId }: Props) {
  const storageKey = `mark-monthly-tasks:${userId}`
  const [currentMonth] = useState(() => monthKey())
  const [monthLabel] = useState(() => new Intl.DateTimeFormat(undefined, {
    month: 'long',
  }).format(new Date()))
  const [tasks, setTasks] = useState<Task[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as StoredTasks | null
      return Array.isArray(saved?.tasks) ? saved.tasks.slice(0, MAX_TASKS) : []
    } catch {
      return []
    }
  })
  const [completedByMonth, setCompletedByMonth] = useState<Record<string, string[]>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as StoredTasks | null
      return saved?.completedByMonth && typeof saved.completedByMonth === 'object'
        ? saved.completedByMonth
        : {}
    } catch {
      return {}
    }
  })
  const [text, setText] = useState('')

  const save = (nextTasks: Task[], nextCompleted: Record<string, string[]>) => {
    setTasks(nextTasks)
    setCompletedByMonth(nextCompleted)
    localStorage.setItem(storageKey, JSON.stringify({ tasks: nextTasks, completedByMonth: nextCompleted }))
  }

  const addTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const cleanText = text.trim()
    if (!cleanText || tasks.length >= MAX_TASKS) return
    save([...tasks, { id: crypto.randomUUID(), text: cleanText }], completedByMonth)
    setText('')
  }

  const deleteTask = (taskId: string) => {
    const nextCompleted = Object.fromEntries(
      Object.entries(completedByMonth).map(([month, ids]) => [
        month,
        ids.filter((id) => id !== taskId),
      ]),
    )
    save(tasks.filter((task) => task.id !== taskId), nextCompleted)
  }

  const toggleTask = (taskId: string) => {
    const monthIds = completedByMonth[currentMonth] ?? []
    const nextMonthIds = monthIds.includes(taskId)
      ? monthIds.filter((id) => id !== taskId)
      : [...monthIds, taskId]
    save(tasks, { ...completedByMonth, [currentMonth]: nextMonthIds })
  }

  const completedIds = completedByMonth[currentMonth] ?? []

  return (
    <aside className="monthly-tasks" aria-label={`${monthLabel} tasks`}>
      <div className="monthly-tasks-heading">
        <div>
          <p className="eyebrow">MONTHLY FOCUS</p>
          <h2>{monthLabel}</h2>
        </div>
        <span className="task-count">{completedIds.length}/{tasks.length}</span>
      </div>

      <div className="task-list">
        {tasks.map((task) => {
          const completed = completedIds.includes(task.id)
          return (
            <div className={`monthly-task${completed ? ' completed' : ''}`} key={task.id}>
              <button
                type="button"
                className="task-check"
                onClick={() => toggleTask(task.id)}
                aria-label={`${completed ? 'Mark incomplete' : 'Mark complete'}: ${task.text}`}
                aria-pressed={completed}
              >
                {completed && <Check size={13} />}
              </button>
              <span className="task-text">{task.text}</span>
              <button
                type="button"
                className="task-delete"
                onClick={() => deleteTask(task.id)}
                aria-label={`Delete task: ${task.text}`}
                title="Delete task"
              >
                <Trash2 size={14} />
              </button>
            </div>
          )
        })}
        {!tasks.length && <p className="tasks-empty">Add up to 5 goals for this month.</p>}
      </div>

      {tasks.length < MAX_TASKS && (
        <form className="monthly-task-form" onSubmit={addTask}>
          <input
            type="text"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={80}
            placeholder="Add a monthly task"
            aria-label="New monthly task"
          />
          <button type="submit" aria-label="Add monthly task" disabled={!text.trim()}>
            <Plus size={16} />
          </button>
        </form>
      )}
    </aside>
  )
}
