// /me/settings — Email notification preferences (auth-gated)

import React, { useEffect, useState } from 'react'
import { createFileRoute, redirect } from '@tanstack/react-router'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'
import { LoadingState } from '~/components/ui'

export const Route = createFileRoute('/me/settings')({
  head: () => ({ meta: [{ title: 'Settings — barkboard.club' }] }),
  beforeLoad: ({ context, location }) => {
    if (!context.initialUser) {
      throw redirect({ to: '/signin', search: { redirect: location.href } })
    }
  },
  component: SettingsPage,
})

// ─── Types ───────────────────────────────────────────────────────────────────

interface UserPrefs {
  email_buddy_checkins: boolean
  email_park_conditions: boolean
}

// ─── Page ────────────────────────────────────────────────────────────────────

function SettingsPage() {
  const [prefs, setPrefs] = useState<UserPrefs>({
    email_buddy_checkins: false,
    email_park_conditions: false,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    fetch('/api/me')
      .then(r => r.json() as Promise<Record<string, unknown>>)
      .then(data => {
        setPrefs({
          email_buddy_checkins: !!data.email_buddy_checkins,
          email_park_conditions: !!data.email_park_conditions,
        })
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  async function handleToggle(field: keyof UserPrefs) {
    const prev = prefs[field]
    const next = !prev
    setPrefs(p => ({ ...p, [field]: next }))
    setSaving(true)
    try {
      const res = await fetch('/api/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ [field]: next }),
      })
      if (!res.ok) throw new Error('Save failed')
      // Reconcile state with server response (authoritative after write).
      const updated = await res.json() as UserPrefs
      setPrefs({
        email_buddy_checkins: !!updated.email_buddy_checkins,
        email_park_conditions: !!updated.email_park_conditions,
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      // revert on failure
      setPrefs(p => ({ ...p, [field]: prev }))
    } finally {
      setSaving(false)
    }
  }

  return (
    <PrimaryRouteLayout>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-display font-extrabold text-[color:var(--color-bark)]">
          Settings
        </h1>
        {saved && (
          <span className="text-xs font-semibold text-green-600">Saved.</span>
        )}
      </div>

      {loading ? (
        <LoadingState />
      ) : (
        <div className="space-y-6">
          <section>
            <h2 className="text-xs font-semibold text-[color:var(--color-mud)] uppercase tracking-wide mb-3">
              Email notifications
            </h2>
            <div className="bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl divide-y divide-[color:var(--color-bone)]">

              {/* Bark buddy check-ins */}
              <div className="flex items-center justify-between gap-4 px-4 py-4">
                <div className="min-w-0">
                  <p id="label-buddy-checkins" className="text-sm font-semibold text-[color:var(--color-bark)]">Bark buddy check-ins</p>
                  <p className="text-xs text-[color:var(--color-mud)] mt-0.5">
                    Email me when bark buddies check in at a park
                  </p>
                </div>
                <button
                  role="switch"
                  aria-checked={prefs.email_buddy_checkins}
                  aria-labelledby="label-buddy-checkins"
                  onClick={() => void handleToggle('email_buddy_checkins')}
                  disabled={saving}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)] focus:ring-offset-2 disabled:opacity-50 ${prefs.email_buddy_checkins ? 'bg-[color:var(--color-paw)]' : 'bg-[color:var(--color-bone)]'}`}
                >
                  <span aria-hidden className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ${prefs.email_buddy_checkins ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

              {/* Park conditions */}
              <div className="flex items-center justify-between gap-4 px-4 py-4">
                <div className="min-w-0">
                  <p id="label-park-conditions" className="text-sm font-semibold text-[color:var(--color-bark)]">Park conditions</p>
                  <p className="text-xs text-[color:var(--color-mud)] mt-0.5">
                    Email me about conditions at my favorite parks
                  </p>
                </div>
                <button
                  role="switch"
                  aria-checked={prefs.email_park_conditions}
                  aria-labelledby="label-park-conditions"
                  onClick={() => void handleToggle('email_park_conditions')}
                  disabled={saving}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)] focus:ring-offset-2 disabled:opacity-50 ${prefs.email_park_conditions ? 'bg-[color:var(--color-paw)]' : 'bg-[color:var(--color-bone)]'}`}
                >
                  <span aria-hidden className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ${prefs.email_park_conditions ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>

            </div>
          </section>
        </div>
      )}
    </PrimaryRouteLayout>
  )
}
