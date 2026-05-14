// BarkBuddySection — manages bark-buddy broadcaster/audience relationships for a dog.
// Extracted from routes/dogs/$dogId.tsx (FR16).
// Owner-only: rendered only when isOwner = true in DogProfilePage.

import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { DogSilhouette } from '~/components/icons'
import { LoadingState } from '~/components/ui'

// Minimal dog shape needed for display — mirrors PublicDog in $dogId.tsx
interface BuddyDog {
  id: string
  name: string
}

interface BarkBuddyBroadcastRow {
  broadcaster_dog_id: string
  audience_dog_id: string
  audience_muted: boolean
  audience_dog_name: string
  audience_dog_photo_url: string | null
  audience_owner_id: string | null
  audience_owner_display_name: string | null
}

interface BarkBuddyAudienceRow {
  broadcaster_dog_id: string
  audience_dog_id: string
  audience_muted: boolean
  broadcaster_dog_name: string
  broadcaster_dog_photo_url: string | null
  broadcaster_owner_id: string | null
  broadcaster_owner_display_name: string | null
}

interface BarkBuddyData {
  as_broadcaster: BarkBuddyBroadcastRow[]
  as_audience: BarkBuddyAudienceRow[]
}

interface BarkBuddySectionProps {
  dog: BuddyDog
}

export function BarkBuddySection({ dog }: BarkBuddySectionProps) {
  const [data, setData] = useState<BarkBuddyData | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionError, setActionError] = useState<string | null>(null)
  const [showAddListener, setShowAddListener] = useState(false)
  const [eligible, setEligible] = useState<{ id: string; name: string; photo_url: string | null }[]>([])
  const [addingId, setAddingId] = useState<string | null>(null)

  function loadData() {
    setLoading(true)
    fetch('/api/bark-buddies')
      .then(r => r.json() as Promise<BarkBuddyData>)
      .then(setData)
      .catch(() => setData({ as_broadcaster: [], as_audience: [] }))
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadData() }, [dog.id])

  // Rows where this dog is the broadcaster (i.e. dogs we're broadcasting to)
  const broadcastingTo = data?.as_broadcaster.filter(r => r.broadcaster_dog_id === dog.id) ?? []
  // Rows where this dog is the audience member (i.e. broadcasters who've added us)
  const addedTo = data?.as_audience.filter(r => r.audience_dog_id === dog.id) ?? []

  async function handleRemove(audienceDogId: string) {
    setActionError(null)
    try {
      const res = await fetch('/api/bark-buddies', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ broadcasterDogId: dog.id, audienceDogId }),
      })
      if (!res.ok) {
        const err = await res.json() as { error: unknown }
        setActionError(typeof err.error === 'string' ? err.error : 'Remove failed.')
        return
      }
      loadData()
    } catch {
      setActionError('Something went wrong.')
    }
  }

  async function handleToggleMute(audienceDogId: string, currentlyMuted: boolean) {
    setActionError(null)
    try {
      const res = await fetch('/api/bark-buddies/mute', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ broadcasterDogId: dog.id, audienceDogId, muted: !currentlyMuted }),
      })
      if (!res.ok) {
        const err = await res.json() as { error: unknown }
        setActionError(typeof err.error === 'string' ? err.error : 'Mute toggle failed.')
        return
      }
      loadData()
    } catch {
      setActionError('Something went wrong.')
    }
  }

  async function handleShowAddListener() {
    setShowAddListener(true)
    setEligible([])
    const res = await fetch(`/api/bark-buddies/eligible?broadcasterDogId=${dog.id}`)
    const data = await res.json() as { eligible: typeof eligible }
    setEligible(data.eligible)
  }

  async function handleAddListener(audienceDogId: string) {
    setAddingId(audienceDogId)
    const res = await fetch('/api/bark-buddies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ broadcasterDogId: dog.id, audienceDogId }),
    })
    setAddingId(null)
    if (res.ok) {
      setShowAddListener(false)
      setEligible([])
      loadData()
    } else {
      const err = await res.json() as { error: unknown }
      setActionError(typeof err.error === 'string' ? err.error : 'Add failed.')
    }
  }

  return (
    <div className="mt-6">
      <h2 className="text-base font-display font-bold text-[color:var(--color-bark)] mb-4 flex items-center gap-2">
        Bark Buddies
      </h2>

      {loading ? (
        <LoadingState size="sm" />
      ) : (
        <div className="space-y-5">
          {actionError && (
            <p role="alert" className="text-xs text-red-500">{actionError}</p>
          )}

          {/* My Listeners — dogs we granted visibility */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[color:var(--color-mud)] opacity-60 mb-2">
              My Listeners
            </p>
            {broadcastingTo.length === 0 ? (
              <p className="text-sm text-[color:var(--color-mud)] opacity-60 italic">
                No listeners yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {broadcastingTo.map(row => (
                  <li
                    key={row.audience_dog_id}
                    className="flex items-center gap-3 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl px-3 py-2"
                  >
                    <div className="w-6 h-6 rounded-full bg-[color:var(--color-bone)] border border-white shadow overflow-hidden flex items-center justify-center shrink-0">
                      {row.audience_dog_photo_url
                        ? <img src={row.audience_dog_photo_url} alt={row.audience_dog_name} className="w-full h-full object-cover" />
                        : <DogSilhouette size={14} aria-hidden />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm text-[color:var(--color-bark)] font-medium block truncate">
                        {row.audience_dog_name}
                      </span>
                      {row.audience_owner_id && row.audience_owner_display_name && (
                        <Link
                          to="/profile/$ownerId"
                          params={{ ownerId: row.audience_owner_id }}
                          className="text-[10px] text-[color:var(--color-paw)] hover:underline truncate"
                        >
                          {row.audience_owner_display_name}
                        </Link>
                      )}
                    </div>
                    <button
                      onClick={() => handleToggleMute(row.audience_dog_id, row.audience_muted)}
                      className="text-xs px-2 py-1 rounded-full border border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:border-[color:var(--color-paw)] hover:text-[color:var(--color-paw)] transition-colors"
                    >
                      {row.audience_muted ? 'Unmute' : 'Mute'}
                    </button>
                    <button
                      onClick={() => handleRemove(row.audience_dog_id)}
                      className="text-xs px-2 py-1 rounded-full border border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:border-red-400 hover:text-red-500 transition-colors"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {/* Add listener */}
            {!showAddListener ? (
              <button
                onClick={handleShowAddListener}
                className="mt-2 text-xs px-3 py-1.5 rounded-full border border-dashed border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:border-[color:var(--color-paw)] hover:text-[color:var(--color-paw)] transition-colors"
              >
                + Add listener
              </button>
            ) : eligible.length === 0 ? (
              <p className="mt-2 text-sm text-[color:var(--color-mud)] opacity-60 italic">
                No eligible friends — mutual sniffs only.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {eligible.map(e => (
                  <li key={e.id} className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-full bg-[color:var(--color-bone)] overflow-hidden flex items-center justify-center shrink-0">
                      {e.photo_url
                        ? <img src={e.photo_url} alt={e.name} className="w-full h-full object-cover" />
                        : <DogSilhouette size={12} aria-hidden />}
                    </div>
                    <span className="text-sm text-[color:var(--color-bark)] flex-1">{e.name}</span>
                    <button
                      onClick={() => handleAddListener(e.id)}
                      disabled={addingId === e.id}
                      className="text-xs px-2 py-1 rounded-full border border-[color:var(--color-bone)] text-[color:var(--color-mud)] hover:border-[color:var(--color-paw)] hover:text-[color:var(--color-paw)] transition-colors disabled:opacity-50"
                    >
                      {addingId === e.id ? '…' : 'Add'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Listening To — broadcasters that include this dog as audience */}
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[color:var(--color-mud)] opacity-60 mb-2">
              Listening To
            </p>
            {addedTo.length === 0 ? (
              <p className="text-sm text-[color:var(--color-mud)] opacity-60 italic">
                {dog.name} isn't listening to anyone yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {addedTo.map(row => (
                  <li
                    key={row.broadcaster_dog_id}
                    className="flex items-center gap-3 bg-[color:var(--color-cloud)] border border-[color:var(--color-bone)] rounded-xl px-3 py-2"
                  >
                    <div className="w-6 h-6 rounded-full bg-[color:var(--color-bone)] border border-white shadow overflow-hidden flex items-center justify-center shrink-0">
                      {row.broadcaster_dog_photo_url
                        ? <img src={row.broadcaster_dog_photo_url} alt={row.broadcaster_dog_name} className="w-full h-full object-cover" />
                        : <DogSilhouette size={14} aria-hidden />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-sm text-[color:var(--color-bark)] font-medium block truncate">
                        {row.broadcaster_dog_name}
                      </span>
                      {row.broadcaster_owner_id && row.broadcaster_owner_display_name && (
                        <Link
                          to="/profile/$ownerId"
                          params={{ ownerId: row.broadcaster_owner_id }}
                          className="text-[10px] text-[color:var(--color-paw)] hover:underline truncate"
                        >
                          {row.broadcaster_owner_display_name}
                        </Link>
                      )}
                    </div>
                    {row.audience_muted && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[color:var(--color-bone)] text-[color:var(--color-mud)] opacity-70">
                        muted
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
