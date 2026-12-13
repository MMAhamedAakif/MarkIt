import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, CirclePlus, Leaf, LoaderCircle, LogOut, Upload } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import AuthPage from './components/AuthPage'
import CommitForm from './components/CommitForm'
import Heatmap from './components/Heatmap'
import PhotoModal from './components/PhotoModal'
import StatsCards from './components/StatsCards'
import ThemeToggle from './components/ThemeToggle'
import Timeline from './components/Timeline'
import { createBackup, parseBackup } from './lib/backup'
import { deleteEntry, exportEntries, getEntries, importEntries, importLegacyEntries, saveEntry } from './lib/db'
import { formatDate, toLocalDateString } from './lib/dates'
import { getSupabaseClient } from './lib/supabase'
import { calculateStats } from './lib/streaks'
import type { Entry, Theme } from './types'

function getInitialTheme(): Theme {
  const saved = localStorage.getItem('mark-theme')
  if (saved === 'light' || saved === 'dark') return saved
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const [entries, setEntries] = useState<Entry[]>([])
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null)
  const [photoToView, setPhotoToView] = useState<string | null>(null)
  const [theme, setTheme] = useState<Theme>(getInitialTheme)
  const [hasExplicitTheme, setHasExplicitTheme] = useState(() => localStorage.getItem('mark-theme') !== null)
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [, setLegacyImportVersion] = useState(0)
  const [importingLegacy, setImportingLegacy] = useState(false)
  const importInput = useRef<HTMLInputElement>(null)
  const [today] = useState(() => toLocalDateString(new Date()))
  const userId = session?.user.id
  const loading = Boolean(userId && loadedUserId !== userId)
  const legacyImported = Boolean(userId && localStorage.getItem(`mark-legacy-imported:${userId}`) === 'true')

  const refreshEntries = async () => {
    if (userId) setEntries(await getEntries(userId))
  }

  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined
    void (async () => {
      try {
        const supabase = getSupabaseClient()
        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
          if (active) {
            setSession(nextSession)
            setAuthError('')
          }
        })
        unsubscribe = () => subscription.unsubscribe()
        const { data, error: sessionError } = await supabase.auth.getSession()
        if (sessionError) throw sessionError
        if (active) setSession(data.session)
      } catch (reason) {
        if (active) setAuthError(reason instanceof Error ? reason.message : 'Could not restore your session.')
      } finally {
        if (active) setAuthLoading(false)
      }
    })()
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  useEffect(() => {
    if (!userId) {
      return
    }
    let active = true
    void (async () => {
      try {
        const loadedEntries = await getEntries(userId)
        if (active) {
          setEntries(loadedEntries)
          setError('')
          setLoadedUserId(userId)
        }
      } catch (reason) {
        if (active) {
          setEntries([])
          setError(reason instanceof Error ? reason.message : 'Could not load your achievements.')
          setLoadedUserId(userId)
        }
      }
    })()
    return () => { active = false }
  }, [userId])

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
    if (!userId) throw new Error('Please log in to save your wins.')
    try {
      await saveEntry(entry, userId)
    } catch (reason) {
      try {
        await refreshEntries()
      } catch (refreshReason) {
        setError(refreshReason instanceof Error ? refreshReason.message : 'Could not refresh your achievements.')
      }
      throw reason
    }
    await refreshEntries()
    setNotice(editingEntry ? 'Your win has been updated.' : 'Your win has been marked.')
    setError('')
  }

  const handleDelete = async (id: string) => {
    try {
      if (!userId) throw new Error('Please log in to delete your wins.')
      await deleteEntry(id, userId)
      await refreshEntries()
      setNotice('Achievement deleted.')
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete this achievement.')
      try {
        await refreshEntries()
      } catch (refreshReason) {
        setError(refreshReason instanceof Error ? refreshReason.message : 'Could not refresh your achievements.')
      }
    }
  }

  const handleExport = async () => {
    try {
      if (!userId) throw new Error('Please log in to export your wins.')
      const backup = await createBackup(await exportEntries(userId))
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
      if (!userId) throw new Error('Please log in to import your wins.')
      const parsed = parseBackup(JSON.parse(await file.text()))
      await importEntries(parsed, userId)
      await refreshEntries()
      setNotice(`${parsed.length} ${parsed.length === 1 ? 'achievement' : 'achievements'} imported. Matching IDs were updated.`)
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not import this backup.')
    }
  }

  const handleLegacyImport = async () => {
    if (!userId) return
    setImportingLegacy(true)
    try {
      const importedCount = await importLegacyEntries(userId)
      localStorage.setItem(`mark-legacy-imported:${userId}`, 'true')
      setLegacyImportVersion((version) => version + 1)
      await refreshEntries()
      setNotice(importedCount
        ? `${importedCount} ${importedCount === 1 ? 'achievement' : 'achievements'} moved from this device.`
        : 'No old local achievements were found on this device.')
      setError('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not import your old local data.')
    } finally {
      setImportingLegacy(false)
    }
  }

  const handleLogout = async () => {
    try {
      const { error: signOutError } = await getSupabaseClient().auth.signOut()
      if (signOutError) throw signOutError
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not log out.')
    }
  }

  const userEntries = loadedUserId === userId ? entries : []
  const visibleEntries = selectedDate ? userEntries.filter((entry) => entry.date === selectedDate) : userEntries
  const stats = calculateStats(userEntries)

  if (authLoading) {
    return <main className="auth-loading"><LoaderCircle className="spin" size={20} /> Restoring your session…</main>
  }
  if (!session) return <AuthPage initialError={authError} />

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="MARK home" onClick={(event) => { event.preventDefault(); setSelectedDate(null) }}>
          <span className="brand-mark"><Leaf size={17} fill="currentColor" /></span>
          <span>MARK</span>
        </a>
        <nav className="top-actions" aria-label="App controls">
          <details className="help-guide">
            <summary>How to use</summary>
            <div className="help-guide-content">
              <strong>How to use MARK</strong>
              <p>Add wins with an optional note and photo. Use the heatmap to explore days, and edit or delete items from your timeline.</p>
              <p>Entries and private photos sync to your Supabase account when you’re online. Sign in on another device to see the same journal.</p>
              <p>Use “Import my old local data” once on the device that has your IndexedDB journal. JSON backups can be exported without photos.</p>
            </div>
          </details>
          {!legacyImported && (
            <button type="button" className="button button-quiet legacy-import-button" onClick={handleLegacyImport} disabled={importingLegacy} title="Import this device's old IndexedDB journal">
              {importingLegacy ? <LoaderCircle className="spin" size={16} /> : <Upload size={16} />}
              <span>{importingLegacy ? 'Importing…' : 'Import my old local data'}</span>
            </button>
          )}
          <button type="button" className="button button-quiet backup-button" onClick={handleExport} title="Export backup">
            <ArrowDownToLine size={16} /><span>Export</span>
          </button>
          <button type="button" className="button button-quiet backup-button" onClick={() => importInput.current?.click()} title="Import backup">
            <ArrowUpFromLine size={16} /><span>Import</span>
          </button>
          <input ref={importInput} className="sr-only" type="file" accept="application/json,.json" onChange={handleImport} aria-label="Import MARK backup" />
          <span className="top-divider" />
          <ThemeToggle theme={theme} onToggle={() => { setHasExplicitTheme(true); setTheme(theme === 'dark' ? 'light' : 'dark') }} />
          <button type="button" className="button button-quiet logout-button" onClick={handleLogout} title={`Log out ${session.user.email ?? ''}`}>
            <LogOut size={16} /><span>Log out</span>
          </button>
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
          entries={userEntries}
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
      {photoToView && <PhotoModal photoUrl={photoToView} onClose={() => setPhotoToView(null)} />}
    </div>
  )
}

export default App
