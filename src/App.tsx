import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, CirclePlus, Leaf, LoaderCircle } from 'lucide-react'
import CommitForm from './components/CommitForm'
import Heatmap from './components/Heatmap'
import PhotoModal from './components/PhotoModal'
import StatsCards from './components/StatsCards'
import ThemeToggle from './components/ThemeToggle'
import Timeline from './components/Timeline'
import { createBackup, parseBackup } from './lib/backup'
import { deleteEntry, exportEntries, getEntries, importEntries, saveEntry } from './lib/db'
import { formatDate, toLocalDateString } from './lib/dates'
import { calculateStats } from './lib/streaks'
import type { Entry, Theme } from './types'

function getInitialTheme(): Theme {
  const saved = localStorage.getItem('mark-theme')
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function App() {
  const [entries, setEntries] = useState<Entry[]>([])
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null)
  const [photoToView, setPhotoToView] = useState<Blob | null>(null)
  const [theme, setTheme] = useState<Theme>(getInitialTheme)
  const [hasExplicitTheme, setHasExplicitTheme] = useState(() => localStorage.getItem('mark-theme') !== null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const importInput = useRef<HTMLInputElement>(null)
  const [today] = useState(() => toLocalDateString(new Date()))

  const refreshEntries = async () => {
    setEntries(await getEntries())
  }

  useEffect(() => {
    getEntries()
      .then(setEntries)
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Could not load your achievements.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    if (hasExplicitTheme) localStorage.setItem('mark-theme', theme)
    else localStorage.removeItem('mark-theme')
  }, [theme, hasExplicitTheme])

  useEffect(() => {
    if (hasExplicitTheme) return
    const preference = window.matchMedia('(prefers-color-scheme: dark)')
    const updateTheme = (event: MediaQueryListEvent) => setTheme(event.matches ? 'dark' : 'light')
    preference.addEventListener('change', updateTheme)
    return () => preference.removeEventListener('change', updateTheme)
  }, [hasExplicitTheme])

  const openNewEntry = () => {
    setEditingEntry(null)
    setFormOpen(true)
  }

  const openEditEntry = (entry: Entry) => {
    setEditingEntry(entry)
    setFormOpen(true)
  }

  const handleSave = async (entry: Entry) => {
    await saveEntry(entry)
    await refreshEntries()
    setNotice(editingEntry ? 'Your win has been updated.' : 'Your win has been marked.')
    setError('')
  }

  const handleDelete = async (id: string) => {
    try {
      await deleteEntry(id)
      await refreshEntries()
      setNotice('Achievement deleted.')
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete this achievement.')
    }
  }

  const handleExport = async () => {
    try {
      const backup = await createBackup(await exportEntries())
      const url = URL.createObjectURL(new Blob([backup], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = `mark-backup-${toLocalDateString(new Date())}.json`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice('Your MARK backup is ready.')
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not export your achievements.')
    }
  }

  const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const parsed = parseBackup(JSON.parse(await file.text()))
      await importEntries(parsed)
      await refreshEntries()
      setNotice(`${parsed.length} ${parsed.length === 1 ? 'achievement' : 'achievements'} imported. Matching IDs were updated.`)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not import this backup.')
    }
  }

  const visibleEntries = selectedDate ? entries.filter((entry) => entry.date === selectedDate) : entries
  const stats = calculateStats(entries)

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="MARK home" onClick={(event) => { event.preventDefault(); setSelectedDate(null) }}>
          <span className="brand-mark"><Leaf size={17} fill="currentColor" /></span>
          <span>MARK</span>
        </a>
        <nav className="top-actions" aria-label="App controls">
          <button type="button" className="button button-quiet backup-button" onClick={handleExport} title="Export backup">
            <ArrowDownToLine size={16} /><span>Export</span>
          </button>
          <button type="button" className="button button-quiet backup-button" onClick={() => importInput.current?.click()} title="Import backup">
            <ArrowUpFromLine size={16} /><span>Import</span>
          </button>
          <input ref={importInput} className="sr-only" type="file" accept="application/json,.json" onChange={handleImport} aria-label="Import MARK backup" />
          <span className="top-divider" />
          <ThemeToggle theme={theme} onToggle={() => { setHasExplicitTheme(true); setTheme(theme === 'dark' ? 'light' : 'dark') }} />
        </nav>
      </header>

      <main className="main-content">
        <section className="intro">
          <div className="intro-copy">
            <p className="eyebrow intro-date">{formatDate(today, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            <h1>Every win counts.<br /><span>Mark it.</span></h1>
            <p className="intro-subtitle">A little space to notice how far you’ve come.</p>
          </div>
          <button type="button" className="button button-primary hero-add" onClick={openNewEntry}>
            <CirclePlus size={18} /> Add a win
          </button>
          <div className="intro-decoration" aria-hidden="true"><span /><span /><span /><span /><span /></div>
        </section>

        <StatsCards stats={stats} />
        <Heatmap
          entries={entries}
          selectedDate={selectedDate}
          onSelectDate={(date) => setSelectedDate(selectedDate === date ? null : date)}
        />
        <Timeline
          entries={visibleEntries}
          selectedDate={selectedDate}
          onEdit={openEditEntry}
          onDelete={handleDelete}
          onPhotoClick={setPhotoToView}
          onAdd={openNewEntry}
        />

        {loading && <div className="loading-indicator"><LoaderCircle className="spin" size={17} /> Loading your wins…</div>}
        {(error || notice) && (
          <div className={`feedback-message${error ? ' feedback-error' : ''}`} role={error ? 'alert' : 'status'}>
            <span>{error || notice}</span>
            <button type="button" onClick={() => { setError(''); setNotice('') }} aria-label="Dismiss message">×</button>
          </div>
        )}
      </main>

      <footer className="app-footer">
        <span>MARK</span><span>Every win counts. Mark it.</span><span>Made for your own kind of progress.</span>
      </footer>

      <CommitForm
        key={formOpen ? editingEntry?.id ?? 'new' : 'closed'}
        open={formOpen}
        initialEntry={editingEntry}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />
      {photoToView && <PhotoModal photo={photoToView} onClose={() => setPhotoToView(null)} />}
    </div>
  )
}

export default App
