import { createFileRoute, Link } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center">
      <p className="text-6xl mb-6" aria-hidden>🐾</p>
      <h1 className="text-4xl sm:text-5xl font-display font-extrabold text-[color:var(--color-bark)] mb-4">
        barkboard
      </h1>
      <p className="text-lg text-[color:var(--color-mud)] mb-2">
        The dog park — but make it social.
      </p>
      <p className="text-sm text-[color:var(--color-mud)] mb-10 max-w-md mx-auto">
        Check in at the park. Post in your dog's voice. Sniff new friends via link or QR.
        See who's there before you drive over.
      </p>
      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link
          to="/signin"
          className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[color:var(--color-paw)] text-white font-semibold text-sm hover:opacity-90 transition-opacity"
        >
          🐶 Get your dog on the board
        </Link>
      </div>
      <p className="mt-8 text-xs text-[color:var(--color-mud)] opacity-60">
        Already have an account?{' '}
        <Link to="/signin" className="underline">Sign in</Link>
      </p>
    </div>
  )
}
