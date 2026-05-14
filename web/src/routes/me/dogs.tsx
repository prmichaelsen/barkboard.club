// /me/dogs — Manage your dogs (FR3, FR6)
// Lists all dogs owned by the current user; provides add + edit + archive + share UI.
// Auth gate: SSR beforeLoad redirects unauthed visitors to /signin — no flash.
// Data: loader calls getDogs() server fn; mutations refresh via /api/dogs.

import { createFileRoute, redirect, Link, useRouter } from '@tanstack/react-router'
import { getDogs, type Dog } from '~/lib/dogs/server-fn'
import React, { useState, useEffect } from 'react'
import { Dog as DogIcon, X, Share2 } from 'lucide-react'
import { ImageUploader } from '~/lib/upload/ImageUploader'
import { ConfirmModal } from '~/lib/modal/ConfirmModal'

// ─── Invite/Share panel ────────────────────────────────────────────────────────

function SharePanel({ dog, onClose }: { dog: Dog; onClose: () => void }) {
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/dogs/${dog.id}/invite`)
      .then(r => r.json() as Promise<{ token: string }>)
      .then(d => setToken(d.token))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [dog.id])

  const inviteUrl = token ? `${window.location.origin}/sniff/${token}` : null
  const qrSrc = inviteUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(inviteUrl)}`
    : null

  return (
    <div className="p-4 bg-[color:var(--color-cloud)] rounded-xl border border-[color:var(--color-bone)]">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-semibold text-[color:var(--color-bark)]">
          <Share2 size={14} className="inline mr-1" /> Share {dog.name}
        </p>
        <button
          onClick={onClose}
          className="flex items-center gap-1 text-xs text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] transition-colors"
        >
          <X size={12} aria-hidden /> Close
        </button>
      </div>
      {loading ? (
        <p className="text-xs text-[color:var(--color-mud)]">Getting link…</p>
      ) : inviteUrl ? (
        <div className="space-y-3">
          {/* Invite URL */}
          <div>
            <p className="text-xs font-medium text-[color:var(--color-mud)] mb-1">Invite link</p>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={inviteUrl}
                className="flex-1 px-2 py-1.5 bg-white border border-[color:var(--color-bone)] rounded-lg text-[color:var(--color-bark)] select-all"
                onClick={e => (e.target as HTMLInputElement).select()}
              />
              <button
                onClick={() => navigator.clipboard.writeText(inviteUrl)}
                className="px-3 py-1.5 text-xs rounded-lg bg-[color:var(--color-paw)] text-white font-medium hover:opacity-90 transition-opacity shrink-0"
              >
                Copy
              </button>
            </div>
          </div>
          {/* QR code */}
          <div>
            <p className="text-xs font-medium text-[color:var(--color-mud)] mb-2">QR code</p>
            <div className="flex items-start gap-3">
              <img src={qrSrc!} alt="QR code" width={90} height={90} className="rounded-lg border border-[color:var(--color-bone)]" />
              <div className="flex-1 space-y-1.5">
                <a
                  href={qrSrc!}
                  download={`barkboard-${dog.name.toLowerCase()}-qr.png`}
                  className="block text-xs text-[color:var(--color-paw)] underline"
                >
                  Download PNG
                </a>
                <p className="text-xs text-[color:var(--color-mud)] leading-relaxed">
                  Share this QR at the park so new friends can sniff {dog.name}.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-red-500">Failed to load invite link.</p>
      )}
    </div>
  )
}

export const Route = createFileRoute('/me/dogs')({
  beforeLoad: ({ context, location }) => {
    if (!context.initialUser) {
      throw redirect({ to: '/signin', search: { redirect: location.href } })
    }
  },
  loader: () => getDogs(),
  component: DogsPage,
})

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string }
    throw new Error(body.error ?? `HTTP ${res.status}`)
  }
  return res.json() as Promise<T>
}

// ─── Add/Edit Form ────────────────────────────────────────────────────────────

interface DogFormProps {
  initial?: Partial<Dog>
  onSave: (data: DogFormData) => Promise<void>
  onCancel: () => void
  saving: boolean
}

interface DogFormData {
  name: string
  breed: string
  ageYears: string
  bio: string
  favoriteToy: string
  favoriteActivity: string
  allowRebarks: boolean
  photoUrl?: string
}

function DogForm({ initial, onSave, onCancel, saving }: DogFormProps) {
  const [form, setForm] = useState<DogFormData>({
    name: initial?.name ?? '',
    breed: initial?.breed ?? '',
    ageYears: initial?.age_years?.toString() ?? '',
    bio: initial?.bio ?? '',
    favoriteToy: initial?.favorite_toy ?? '',
    favoriteActivity: initial?.favorite_activity ?? '',
    allowRebarks: initial?.allow_rebarks !== 0,
    photoUrl: initial?.photo_url ?? undefined,
  })
  const [error, setError] = useState<string | null>(null)

  function set(field: keyof DogFormData) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      await onSave(form)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
    }
  }

  const inputClass =
    'w-full px-3 py-2 rounded-lg border border-[color:var(--color-bone)] focus:outline-none focus:ring-2 focus:ring-[color:var(--color-paw)] bg-white'
  const labelClass = 'block text-xs font-medium text-[color:var(--color-mud)] mb-1'

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className={labelClass}>Profile photo</label>
        <ImageUploader
          kind="avatar"
          initial={initial?.photo_url ?? undefined}
          onUploaded={({ photoUrl }) => setForm(prev => ({ ...prev, photoUrl }))}
        />
      </div>
      <div>
        <label htmlFor="dog-name" className={labelClass}>Dog's name *</label>
        <input id="dog-name" className={inputClass} required maxLength={80}
          placeholder="Rex" value={form.name} onChange={set('name')} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="dog-breed" className={labelClass}>Breed</label>
          <input id="dog-breed" className={inputClass} maxLength={80}
            placeholder="Lab mix" value={form.breed} onChange={set('breed')} />
        </div>
        <div>
          <label htmlFor="dog-age" className={labelClass}>Age (years)</label>
          <input id="dog-age" className={inputClass} type="number" min={0} max={40} step={0.5}
            placeholder="3" value={form.ageYears} onChange={set('ageYears')} />
        </div>
      </div>
      <div>
        <label htmlFor="dog-bio" className={labelClass}>Bio</label>
        <textarea id="dog-bio" className={inputClass + ' resize-none'} rows={2} maxLength={500}
          placeholder="Chief squirrel investigator and tennis-ball enthusiast."
          value={form.bio} onChange={set('bio')} />
      </div>
      <div>
        <label htmlFor="dog-toy" className={labelClass}>Favorite toy</label>
        <input id="dog-toy" className={inputClass} maxLength={120}
          placeholder="My favorite toy is..." value={form.favoriteToy} onChange={set('favoriteToy')} />
      </div>
      <div>
        <label htmlFor="dog-activity" className={labelClass}>Favorite thing to do</label>
        <input id="dog-activity" className={inputClass} maxLength={120}
          placeholder="My favorite thing to do is..." value={form.favoriteActivity} onChange={set('favoriteActivity')} />
      </div>
      <div>
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={form.allowRebarks}
            onChange={e => setForm(prev => ({ ...prev, allowRebarks: e.target.checked }))}
            className="w-4 h-4 rounded border-[color:var(--color-bone)] accent-[color:var(--color-paw)]"
          />
          <span className="text-xs text-[color:var(--color-mud)]">Allow others to rebark my barks</span>
        </label>
      </div>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-3 pt-1">
        <button type="submit" disabled={saving}
          className="flex-1 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-50">
          {saving ? 'Saving…' : 'Save dog'}
        </button>
        <button type="button" onClick={onCancel}
          className="px-4 py-2 rounded-full border border-[color:var(--color-bone)] text-sm font-medium text-[color:var(--color-mud)] hover:bg-[color:var(--color-cloud)] transition-colors">
          Cancel
        </button>
      </div>
    </form>
  )
}

// ─── Dog Card ────────────────────────────────────────────────────────────────

interface DogCardProps {
  dog: Dog
  onEdit: () => void
  onArchive: () => void
  onShare: () => void
  sharing: boolean
}

function DogCard({ dog, onEdit, onArchive, onShare, sharing }: DogCardProps) {
  return (
    <div className="flex items-start gap-4 p-4 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl">
      <div className="w-12 h-12 rounded-full bg-[color:var(--color-cloud)] flex items-center justify-center flex-shrink-0">
        {dog.photo_url
          ? <img src={dog.photo_url} alt={dog.name} className="w-full h-full object-cover rounded-full" />
          : <DogIcon size={24} aria-hidden />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-[color:var(--color-bark)] truncate">{dog.name}</p>
        {dog.breed && <p className="text-xs text-[color:var(--color-mud)]">{dog.breed}{dog.age_years != null ? `, ${dog.age_years}y` : ''}</p>}
        {dog.bio && <p className="text-xs text-[color:var(--color-mud)] mt-1 line-clamp-2">{dog.bio}</p>}
        <div className="flex gap-3 mt-2">
          <button onClick={onEdit}
            className="text-xs text-[color:var(--color-paw)] font-medium hover:underline">
            Edit
          </button>
          <Link
            to="/dogs/$dogId"
            params={{ dogId: dog.id }}
            className="text-xs text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)] transition-colors"
          >
            View profile
          </Link>
          <button onClick={onShare}
            className={`text-xs font-medium transition-colors ${sharing ? 'text-[color:var(--color-paw)]' : 'text-[color:var(--color-mud)] hover:text-[color:var(--color-paw)]'}`}>
            {sharing ? 'Hide QR' : 'Share'}
          </button>
          <button onClick={onArchive}
            className="text-xs text-[color:var(--color-mud)] hover:text-red-600 transition-colors">
            Archive
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

function DogsPage() {
  const router = useRouter()
  const dogs = Route.useLoaderData()
  const [showAdd, setShowAdd] = useState(false)
  const [editDog, setEditDog] = useState<Dog | null>(null)
  const [shareDog, setShareDog] = useState<Dog | null>(null)
  const [saving, setSaving] = useState(false)
  const [archiveTarget, setArchiveTarget] = useState<Dog | null>(null)

  async function handleAdd(form: DogFormData) {
    setSaving(true)
    try {
      await apiFetch('/api/dogs', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          breed: form.breed || undefined,
          ageYears: form.ageYears ? Number(form.ageYears) : undefined,
          bio: form.bio || undefined,
          favoriteToy: form.favoriteToy || undefined,
          favoriteActivity: form.favoriteActivity || undefined,
          allowRebarks: form.allowRebarks,
          photoUrl: form.photoUrl || undefined,
        }),
      })
      setShowAdd(false)
      await router.invalidate()
    } finally {
      setSaving(false)
    }
  }

  async function handleEdit(form: DogFormData) {
    if (!editDog) return
    setSaving(true)
    try {
      await apiFetch(`/api/dogs/${editDog.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: form.name,
          breed: form.breed || undefined,
          ageYears: form.ageYears ? Number(form.ageYears) : undefined,
          bio: form.bio || undefined,
          favoriteToy: form.favoriteToy || undefined,
          favoriteActivity: form.favoriteActivity || undefined,
          allowRebarks: form.allowRebarks,
          photoUrl: form.photoUrl || undefined,
        }),
      })
      setEditDog(null)
      await router.invalidate()
    } finally {
      setSaving(false)
    }
  }

  function handleArchive(dog: Dog) {
    setArchiveTarget(dog)
  }

  async function doArchive() {
    if (!archiveTarget) return
    await apiFetch(`/api/dogs/${archiveTarget.id}/archive`, { method: 'POST' })
    setArchiveTarget(null)
    await router.invalidate()
  }

  return (
    <div className="max-w-lg mx-auto px-4 sm:px-6 py-12">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-display font-extrabold text-[color:var(--color-bark)]">
          My dogs
        </h1>
        <div className="flex items-center gap-3">
          {!showAdd && !editDog && (
            <button
              onClick={() => setShowAdd(true)}
              className="px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-sm font-semibold hover:opacity-90 transition-opacity"
            >
              + Add dog
            </button>
          )}
          <a
            href="/api/auth/sign-out"
            className="text-xs text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] transition-colors"
          >
            Sign out
          </a>
        </div>
      </div>

      {/* Add form */}
      {showAdd && (
        <div className="mb-6 p-4 bg-[color:var(--color-cloud)] rounded-xl border border-[color:var(--color-bone)]">
          <p className="text-sm font-semibold text-[color:var(--color-bark)] mb-4">
            Add a dog
          </p>
          <DogForm onSave={handleAdd} onCancel={() => setShowAdd(false)} saving={saving} />
        </div>
      )}

      {/* Dog list */}
      {dogs.length === 0 && !showAdd ? (
        <div className="text-center py-16 border-2 border-dashed border-[color:var(--color-bone)] rounded-xl">
          <div className="flex justify-center mb-3" aria-hidden><DogIcon size={40} /></div>
          <p className="font-semibold text-[color:var(--color-bark)] mb-1">No dogs yet</p>
          <p className="text-sm text-[color:var(--color-mud)] mb-4">
            Add your first dog to get started.
          </p>
          <button
            onClick={() => setShowAdd(true)}
            className="px-6 py-2.5 rounded-full bg-[color:var(--color-paw)] text-white text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            Add your first dog
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {dogs.map(dog =>
            editDog?.id === dog.id ? (
              <div key={dog.id} className="p-4 bg-[color:var(--color-cloud)] rounded-xl border border-[color:var(--color-bone)]">
                <p className="text-sm font-semibold text-[color:var(--color-bark)] mb-4">
                  Editing {dog.name}
                </p>
                <DogForm initial={dog} onSave={handleEdit} onCancel={() => setEditDog(null)} saving={saving} />
              </div>
            ) : (
              <div key={dog.id} className="space-y-2">
                <DogCard
                  dog={dog}
                  onEdit={() => setEditDog(dog)}
                  onArchive={() => handleArchive(dog)}
                  onShare={() => setShareDog(shareDog?.id === dog.id ? null : dog)}
                  sharing={shareDog?.id === dog.id}
                />
                {shareDog?.id === dog.id && (
                  <SharePanel dog={dog} onClose={() => setShareDog(null)} />
                )}
              </div>
            )
          )}
        </div>
      )}

      <ConfirmModal
        open={archiveTarget !== null}
        onOpenChange={open => { if (!open) setArchiveTarget(null) }}
        title={`Archive ${archiveTarget?.name ?? 'dog'}?`}
        body="They'll no longer appear at the park or on your profile. This can be undone by contacting support."
        confirmLabel="Archive"
        confirmTone="danger"
        onConfirm={() => { void doArchive() }}
      />
    </div>
  )
}
