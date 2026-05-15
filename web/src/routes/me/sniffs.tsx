// /me/sniffs — Share your dogs to get new sniff connections
// Auth gate: SSR beforeLoad redirects unauthed visitors to /signin — no flash.
// Data: loader calls getDogs server fn; no client-side fetch for initial data.

import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { PrimaryRouteLayout } from '~/components/layout/PrimaryRouteLayout'
import { ShareSniff } from '~/components/bark/ShareSniff'
import { EmptyState } from '~/components/ui'
import { getDogs } from '~/lib/dogs/server-fn'

export const Route = createFileRoute('/me/sniffs')({
  head: () => ({ meta: [{ title: 'Sniff friends — barkboard.club' }] }),
  beforeLoad: ({ context, location }) => {
    if (!context.initialUser) {
      throw redirect({ to: '/signin', search: { redirect: location.href } })
    }
  },
  loader: () => import.meta.env.SSR
    ? import('~/lib/dogs/server-impl.server').then(m => m.getDogsFn())
    : getDogs(),
  component: SniffsPage,
})

// ─── Page ─────────────────────────────────────────────────────────────────────

function SniffsPage() {
  const dogs = Route.useLoaderData()

  return (
    <PrimaryRouteLayout>
      <div className="mb-6">
        <h1 className="text-3xl font-display font-extrabold text-[color:var(--color-bark)]">
          Sniffs
        </h1>
        <p className="text-sm text-[color:var(--color-mud)] mt-1">
          Share a link so new friends can sniff your dog at the park.
        </p>
      </div>

      {dogs.length === 0 ? (
        <EmptyState
          bordered
          icon={<span aria-hidden>🐾</span>}
          title="No dogs yet"
          body="Add a dog first, then share their invite link to make sniff connections."
          action={
            <Link
              to="/me/dogs"
              className="inline-flex px-4 py-2 rounded-full bg-[color:var(--color-paw)] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Add a dog
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {dogs.map(dog => (
            <ShareSniff key={dog.id} dog={dog} />
          ))}
        </div>
      )}
    </PrimaryRouteLayout>
  )
}
