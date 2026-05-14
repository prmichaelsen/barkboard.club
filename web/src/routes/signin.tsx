import { createFileRoute, redirect } from '@tanstack/react-router'
import React, { useState } from 'react'
import { Mail } from 'lucide-react'

export const Route = createFileRoute('/signin')({
  head: () => ({ meta: [{ title: 'Sign in — barkboard.club' }] }),
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  beforeLoad: ({ context, search }) => {
    if (context.initialUser) {
      throw redirect({ to: search.redirect ?? '/' })
    }
  },
  component: SignIn,
})

function SignIn() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/auth/sign-in/magic-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({})) as { message?: string }
        throw new Error(body.message ?? 'Sign-in failed')
      }
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center">
        <Mail size={40} className="mx-auto mb-4 text-[color:var(--color-paw)]" />
        <h1 className="text-2xl font-display font-extrabold text-[color:var(--color-bark)] mb-3">
          Check your email
        </h1>
        <p className="text-sm text-[color:var(--color-mud)]">
          We sent a magic link to <strong>{email}</strong>. Click it to sign in — no password needed.
        </p>
      </div>
    )
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <p className="text-4xl mb-4 text-center" aria-hidden>🐾</p>
      <h1 className="text-2xl font-display font-extrabold text-[color:var(--color-bark)] mb-2 text-center">
        Sign in to barkboard
      </h1>
      <p className="text-sm text-[color:var(--color-mud)] mb-8 text-center">
        Enter your email. We&rsquo;ll send a magic link — no password required.
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-[color:var(--color-ink)] mb-1">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-4 py-2.5 rounded-lg border border-[color:var(--color-bone)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)] bg-white text-base"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-full bg-[color:var(--color-paw)] text-white font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          {loading ? 'Sending…' : 'Send magic link'}
        </button>
        {error && (
          <p role="alert" className="text-sm text-[color:var(--color-amber)]">{error}</p>
        )}
      </form>
    </div>
  )
}
