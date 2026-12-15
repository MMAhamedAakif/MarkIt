import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import confetti from 'canvas-confetti'
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion'
import { ArrowDownToLine, ArrowUp, ArrowUpFromLine, CirclePlus, LoaderCircle, LogOut, Menu, Plus, Upload, X } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import AuthPage from './components/AuthPage'
import CommitForm from './components/CommitForm'
import EntryModal from './components/EntryModal'
import Heatmap from './components/Heatmap'
import StatsCards from './components/StatsCards'
import ThemeToggle from './components/ThemeToggle'
import Timeline from './components/Timeline'
import { createBackup, parseBackup } from './lib/backup'
import { deleteEntry, exportEntries, getEntries, importEntries, importLegacyEntries, saveEntry } from './lib/db'
import { toLocalDateString } from './lib/dates'
import { resizePhoto } from './lib/photos'
import { getSupabaseClient } from './lib/supabase'
import { calculateStats } from './lib/streaks'
import type { Entry, Theme } from './types'

function getInitialTheme(): Theme {
  const saved = localStorage.getItem('mark-theme')
  if (saved === 'light' || saved === 'dark') return saved
  return 'light'
}

const trackingWords = ['Fitness', 'Learning', 'Career', 'Family', 'Habits']

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const [entries, setEntries] = useState<Entry[]>([])
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [formDate, setFormDate] = useState(() => toLocalDateString(new Date()))
  const [formOpen, setFormOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null)
  const [entryToView, setEntryToView] = useState<Entry | null>(null)
  const [theme, setTheme] = useState<Theme>(getInitialTheme)
  const [activeSection, setActiveSection] = useState('home')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [trackingWordIndex, setTrackingWordIndex] = useState(0)
  const [heatmapPulseDate, setHeatmapPulseDate] = useState<string | null>(null)
  const reduceMotion = useReducedMotion()
  const [isScrolled, setIsScrolled] = useState(false)
  const [showBackToTop, setShowBackToTop] = useState(false)
  const heroRef = useRef<HTMLElement>(null)
  const profileVisualRef = useRef<HTMLElement>(null)
  const { scrollYProgress, scrollY } = useScroll()
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  })
  const glowY = useTransform(heroScrollProgress, [0, 1], [0, 42])
  const avatarY = useTransform(heroScrollProgress, [0, 1], [0, 18])
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string>()
  const [profilePhotoOwnerId, setProfilePhotoOwnerId] = useState<string>()
  const [profilePhotoLoading, setProfilePhotoLoading] = useState(false)
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [, setLegacyImportVersion] = useState(0)
  const [importingLegacy, setImportingLegacy] = useState(false)
  const importInput = useRef<HTMLInputElement>(null)
  const profilePhotoInput = useRef<HTMLInputElement>(null)
  const userId = session?.user.id
  const profilePhotoPath = session?.user.user_metadata.avatar_path
  const loading = Boolean(userId && loadedUserId !== userId)
  const legacyImported = Boolean(userId && localStorage.getItem(`mark-legacy-imported:${userId}`) === 'true')

  useMotionValueEvent(scrollY, 'change', (value) => {
    setIsScrolled(value > 12)
    setShowBackToTop(value > 500)
  })

  const refreshEntries = async () => {
    if (userId) setEntries(await getEntries())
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
        const loadedEntries = await getEntries()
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
    localStorage.setItem('mark-theme', theme)
  }, [theme])

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTrackingWordIndex((index) => (index + 1) % trackingWords.length)
    }, 1900)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    const sections = ['home', 'heatmap', 'timeline', 'stats']
      .map((id) => document.getElementById(id))
      .filter((section): section is HTMLElement => section !== null)
    if (!sections.length) return
    const observer = new IntersectionObserver((observedSections) => {
      const current = observedSections
        .filter((section) => section.isIntersecting)
        .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top)[0]
      if (current) setActiveSection(current.target.id)
    }, { rootMargin: '-96px 0px -65% 0px' })
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [userId])

  useEffect(() => {
    if (!userId || typeof profilePhotoPath !== 'string') return
    let active = true
    void (async () => {
      try {
        const { data, error: signedUrlError } = await getSupabaseClient()
          .storage.from('photos')
          .createSignedUrl(profilePhotoPath, 60 * 60)
        if (signedUrlError) throw signedUrlError
        if (active && data.signedUrl) {
          setProfilePhotoUrl(data.signedUrl)
          setProfilePhotoOwnerId(userId)
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : 'Could not load your profile photo.')
      }
    })()
    return () => { active = false }
  }, [userId, profilePhotoPath])

  const openNewEntry = (date = toLocalDateString(new Date())) => {
    setEditingEntry(null)
    setFormDate(date)
    setFormOpen(true)
  }

  const openEditEntry = (entry: Entry) => {
    setEditingEntry(entry)
    setFormOpen(true)
  }

  const handleSave = async (entry: Entry) => {
    if (!userId) throw new Error('Please log in to save your wins.')
    try {
      await saveEntry(entry)
    } catch (reason) {
      try {
        await refreshEntries()
      } catch (refreshReason) {
        setError(refreshReason instanceof Error ? refreshReason.message : 'Could not refresh your achievements.')
      }
      throw reason
    }
    await refreshEntries()
    if (!editingEntry) {
      setHeatmapPulseDate(entry.date)
      window.setTimeout(() => setHeatmapPulseDate(null), 900)
      if (!reduceMotion) {
        confetti({
          particleCount: 48,
          spread: 58,
          origin: { y: 0.72 },
          colors: ['#16a34a', '#22c55e', '#06b6d4', '#4ade80'],
          disableForReducedMotion: true,
        })
      }
    }
    setNotice(editingEntry ? 'Your win has been updated.' : 'Your win has been marked.')
    setError('')
  }

  const handleDelete = async (id: string) => {
    try {
      if (!userId) throw new Error('Please log in to delete your wins.')
      await deleteEntry(id)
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
      if (!userId) throw new Error('Please log in to import your wins.')
      const parsed = parseBackup(JSON.parse(await file.text()))
      await importEntries(parsed)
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
      const importedCount = await importLegacyEntries()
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

  const handleProfilePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file for your profile photo.')
      return
    }

    setProfilePhotoLoading(true)
    try {
      const { data: { user }, error: userError } = await getSupabaseClient().auth.getUser()
      if (userError) throw userError
      if (!user) throw new Error('Please log in to update your profile photo.')
      const photo = await resizePhoto(file)
      const path = `${user.id}/profile.jpg`
      const supabase = getSupabaseClient()
      const { error: uploadError } = await supabase.storage.from('photos').upload(path, photo, {
        contentType: 'image/jpeg',
        upsert: true,
      })
      if (uploadError) throw uploadError
      const { error: updateError } = await supabase.auth.updateUser({ data: { avatar_path: path } })
      if (updateError) throw updateError
      const { data, error: signedUrlError } = await supabase.storage.from('photos').createSignedUrl(path, 60 * 60)
      if (signedUrlError) throw signedUrlError
      setProfilePhotoUrl(data.signedUrl)
      setProfilePhotoOwnerId(user.id)
      setError('')
      setNotice('Profile photo updated.')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update your profile photo.')
    } finally {
      setProfilePhotoLoading(false)
    }
  }

  const userEntries = loadedUserId === userId ? entries : []
  const stats = calculateStats(userEntries)
  const userEmail = session?.user.email ?? 'YOUR MARK JOURNAL'
  const initials = userEmail.split('@')[0].slice(0, 2).toUpperCase()

  if (authLoading) {
    return <main className="auth-loading"><LoaderCircle className="spin" size={20} /> Restoring your session…</main>
  }
  if (!session) return <AuthPage initialError={authError} />

  return (
    <div className="app-shell">
      <motion.div className="scroll-progress" aria-hidden="true" style={{ scaleX: scrollYProgress }} />
      <header className={`topbar${isScrolled ? ' scrolled' : ''}`}>
        <a className="brand" href="#home" aria-label="MARK home" onClick={() => { setSelectedDate(null); setActiveSection('home'); setMobileNavOpen(false) }}>
          <span className="brand-wordmark">MARK</span>
        </a>
        <nav className={`main-nav${mobileNavOpen ? ' mobile-open' : ''}`} aria-label="Main navigation">
          {[
            ['home', 'Home'],
            ['heatmap', 'Heatmap'],
            ['timeline', 'Timeline'],
            ['stats', 'Stats'],
          ].map(([id, label]) => (
            <a
              key={id}
              className={`nav-link${activeSection === id ? ' active' : ''}`}
              href={`#${id}`}
              aria-current={activeSection === id ? 'page' : undefined}
              onClick={() => { setActiveSection(id); setMobileNavOpen(false) }}
            >
              {label}
              {activeSection === id && <motion.span className="nav-active-underline" layoutId="nav-active-underline" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            </a>
          ))}
          <details
            id="help"
            className="help-guide"
            open={helpOpen}
            onToggle={(event) => {
              const isOpen = event.currentTarget.open
              setHelpOpen(isOpen)
              if (isOpen) setActiveSection('help')
            }}
          >
            <summary className={`nav-link${activeSection === 'help' ? ' active' : ''}`}>
              Help
              {activeSection === 'help' && <motion.span className="nav-active-underline" layoutId="nav-active-underline" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
            </summary>
            <div className="help-guide-content">
              <strong>How to use MARK</strong>
              <p>The year heatmap shows the last 52 weeks of wins. Hover a square for its date and count, or click it to jump to that day in the glowing timeline.</p>
              <p>The countdown shows how many days remain until next month and its progress ring fills as the days pass. It updates on load, when you return to the tab, and at midnight.</p>
              <p>Timeline cards are compact and sorted by time. Click a card to see its full title, note, date, time, and photo; edit or delete it from the detail view. Swipe a row on mobile to see more cards.</p>
              <p>On mobile, use the floating plus button to mark a win. The navigation menu slides down, and the heatmap scrolls horizontally to the latest weeks.</p>
              <p>Sections and cards animate as you explore. Animations respect your device’s reduced-motion preference.</p>
              <p>Entries and private photos sync to your Supabase account when you’re online. Sign in on another device to see the same journal.</p>
              <p>Use the round sun/moon theme toggle to switch between light and dark. Your choice is saved on this device.</p>
              <p>Use “Import my old local data” once on the device that has your IndexedDB journal. JSON backups can be exported without photos.</p>
              <div className="help-menu-actions">
                {!legacyImported && (
                  <button type="button" className="button button-secondary" onClick={handleLegacyImport} disabled={importingLegacy}>
                    {importingLegacy ? <LoaderCircle size={15} className="spin" /> : <Upload size={15} />}
                    {importingLegacy ? 'Importing…' : 'Import old local data'}
                  </button>
                )}
                <button type="button" className="button button-secondary" onClick={handleExport}>
                  <ArrowDownToLine size={15} /> Export JSON
                </button>
                <button type="button" className="button button-secondary" onClick={() => importInput.current?.click()}>
                  <ArrowUpFromLine size={15} /> Import JSON
                </button>
              </div>
            </div>
          </details>
        </nav>
        <div className="top-actions">
          <button type="button" className="button button-primary nav-mark-button" onClick={() => openNewEntry()}>
            <CirclePlus size={16} /><span>Mark a win</span>
          </button>
          <ThemeToggle theme={theme} onToggle={() => setTheme(theme === 'dark' ? 'light' : 'dark')} />
          <button type="button" className="button button-quiet logout-button" onClick={handleLogout} title={`Log out ${session.user.email ?? ''}`}>
            <LogOut size={16} /><span>Log out</span>
          </button>
          <button type="button" className="icon-button mobile-menu-toggle" onClick={() => setMobileNavOpen(!mobileNavOpen)} aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={mobileNavOpen}>
            {mobileNavOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
        <input ref={importInput} className="sr-only" type="file" accept="application/json,.json" onChange={handleImport} aria-label="Import MARK backup" />
      </header>
      <button type="button" className="mobile-mark-button" onClick={() => openNewEntry()} aria-label="Mark a win">
        <Plus size={23} />
      </button>

      <main className="main-content">
        <motion.section
          className="intro hero-section"
          id="home"
          ref={heroRef}
          initial={reduceMotion ? false : { opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.55 }}
        >
          <div className="intro-copy hero-copy">
            <div className="hero-identity">
              <span className="eyebrow user-label">{userEmail}</span>
              <span className="online-chip"><span /> ACHIEVEMENT LOG ONLINE</span>
            </div>
            <p className="eyebrow intro-date">PERSONAL JOURNAL · DAILY WINS · STREAK TRACKER</p>
            <h1>
              <motion.span className="hero-headline-word" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.45 }}>Every</motion.span>{' '}
              <motion.span className="hero-headline-word" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.12 }}>win</motion.span>{' '}
              <motion.span className="hero-headline-word" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.24 }}>counts.</motion.span>
              <br /><span><motion.span className="hero-headline-word" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.36 }}>Mark</motion.span>{' '}<motion.span className="hero-headline-word" initial={reduceMotion ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.48 }}>it.</motion.span></span>
            </h1>
            <p className="typewriter-line">And I&apos;m tracking:{' '}
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={trackingWords[trackingWordIndex]}
                  className="tracking-word"
                  initial={reduceMotion ? false : 'hidden'}
                  animate="visible"
                  exit={reduceMotion ? undefined : 'hidden'}
                  variants={{ visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.055 } } }}
                >
                  {trackingWords[trackingWordIndex].split('').map((letter, index) => (
                    <motion.span
                      key={`${letter}-${index}`}
                      className="tracking-letter"
                      variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
                    >
                      {letter}
                    </motion.span>
                  ))}
                </motion.span>
              </AnimatePresence>
            </p>
            <p className="intro-subtitle">A calmer way to notice your progress, celebrate small wins, and keep showing up for what matters.</p>
            <div className="hero-stats">
              <div><span>CURRENT STREAK</span><strong>{stats.currentStreak} <small>days</small></strong></div>
              <div><span>TOTAL WINS</span><strong>{stats.total.toLocaleString()}</strong></div>
              <div><span>ACTIVE DAYS</span><strong>{stats.activeDays.toLocaleString()}</strong></div>
              <div><span>LONGEST STREAK</span><strong>{stats.longestStreak} <small>days</small></strong></div>
            </div>
            <div className="hero-actions">
              <button type="button" className="button button-primary hero-add" onClick={() => openNewEntry()}>
                <CirclePlus size={17} /> Mark a win
              </button>
              <a className="button button-secondary" href="#timeline" onClick={() => setActiveSection('timeline')}>View timeline</a>
            </div>
          </div>
          <aside className="profile-visual" aria-label="Your profile" ref={profileVisualRef}>
            <motion.div className="profile-glow" style={{ y: reduceMotion ? 0 : glowY }} />
            <motion.div className="profile-avatar" style={{ y: reduceMotion ? 0 : avatarY }}>
              {profilePhotoOwnerId === userId && profilePhotoUrl
                ? <img src={profilePhotoUrl} alt="Your profile" />
                : <div className="profile-initials">{initials}</div>}
              <button className="profile-upload-button" type="button" onClick={() => profilePhotoInput.current?.click()} disabled={profilePhotoLoading} aria-label="Upload or change profile photo">
                {profilePhotoLoading ? <LoaderCircle size={17} className="spin" /> : <Upload size={16} />}
              </button>
              <input ref={profilePhotoInput} className="sr-only" type="file" accept="image/*" onChange={handleProfilePhotoChange} aria-label="Upload profile photo" />
            </motion.div>
            <p className="profile-caption">{profilePhotoLoading ? 'UPDATING PHOTO…' : 'YOUR STORY, YOUR WAY'}</p>
          </aside>
        </motion.section>

        <StatsCards stats={stats} />
        <Heatmap
          entries={userEntries}
          selectedDate={selectedDate}
          pulseDate={heatmapPulseDate}
          onSelectDate={(date) => setSelectedDate(selectedDate === date ? null : date)}
        />
        <Timeline
          entries={userEntries}
          selectedDate={selectedDate}
          onEdit={openEditEntry}
          onDelete={handleDelete}
          onView={setEntryToView}
          onAdd={() => openNewEntry()}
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

      <AnimatePresence>
        {showBackToTop && (
          <motion.button
            type="button"
            className="back-to-top"
            aria-label="Back to top"
            onClick={() => window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })}
            initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: 12, scale: 0.9 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
          >
            <ArrowUp size={18} />
          </motion.button>
        )}
      </AnimatePresence>

      <CommitForm
        key={editingEntry?.id ?? `new-${formDate}`}
        open={formOpen}
        initialEntry={editingEntry}
        initialDate={formDate}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      />
      <AnimatePresence>
        {entryToView && (
          <EntryModal
            entry={entryToView}
            onClose={() => setEntryToView(null)}
            onEdit={(entry) => {
              setEntryToView(null)
              openEditEntry(entry)
            }}
            onDelete={(id) => {
              setEntryToView(null)
              void handleDelete(id)
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

export default App
