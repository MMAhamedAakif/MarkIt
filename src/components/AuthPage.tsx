import { useState, type FormEvent } from 'react'
import { Leaf, LoaderCircle } from 'lucide-react'
import { getSupabaseClient } from '../lib/supabase'

type Props = { initialError?: string }

export default function AuthPage({ initialError = '' }: Props) {
  const [isSignUp, setIsSignUp] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(initialError)
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setNotice('')
    try {
      if (isSignUp) {
        const { data, error: signUpError } = await getSupabaseClient().auth.signUp({ email, password })
        if (signUpError) throw signUpError
        if (!data.session) setNotice('Check your email to confirm your account, then log in.')
      } else {
        const { error: signInError } = await getSupabaseClient().auth.signInWithPassword({ email, password })
        if (signInError) throw signInError
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not authenticate. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <a className="brand auth-brand" href="#" aria-label="MARK home">
        <span className="brand-mark"><Leaf size={17} fill="currentColor" /></span>
        <span>MARK</span>
      </a>
      <section className="auth-card">
        <p className="eyebrow">{isSignUp ? 'START YOUR JOURNAL' : 'WELCOME BACK'}</p>
        <h1>{isSignUp ? 'Create your account' : 'Your wins are waiting.'}</h1>
        <p className="auth-description">Sign in to keep your achievements synced across your devices.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="field-label" htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            className="text-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <label className="field-label" htmlFor="auth-password">Password</label>
          <input
            id="auth-password"
            className="text-input"
            type="password"
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
            minLength={6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          {(error || initialError) && <p className="form-error" role="alert">{error || initialError}</p>}
          {notice && <p className="auth-notice" role="status">{notice}</p>}
          <button type="submit" className="button button-primary auth-submit" disabled={loading}>
            {loading && <LoaderCircle className="spin" size={17} />}
            {loading ? 'Please wait…' : isSignUp ? 'Create account' : 'Log in'}
          </button>
        </form>
        <p className="auth-switch">
          {isSignUp ? 'Already have an account?' : 'New to MARK?'}
          {' '}
          <button type="button" onClick={() => {
            setIsSignUp(!isSignUp)
            setError('')
            setNotice('')
          }}>
            {isSignUp ? 'Log in' : 'Sign up'}
          </button>
        </p>
      </section>
      <p className="auth-sync-note">Your journal is private to your account and available wherever you log in.</p>
    </main>
  )
}
