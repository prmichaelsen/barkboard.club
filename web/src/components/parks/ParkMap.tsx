// ParkMap — lazy-loaded Leaflet map for park detail page.
// Must NOT be imported statically in SSR-rendered modules: Leaflet accesses
// `window` at module init time and will crash the CF Worker SSR pass.
// Use React.lazy(() => import('~/components/parks/ParkMap')) at call sites.

import { useEffect, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import type { Map as LeafletMap } from 'leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { X, Expand } from 'lucide-react'

// ─── Custom paw marker icon ───────────────────────────────────────────────────
// Leaflet's default marker images break under Vite due to asset URL rewriting.
// Using an inline SVG divIcon avoids the issue and matches bark's paw aesthetic.

const PAW_ICON = L.divIcon({
  html: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40" fill="none">
    <path d="M16 2C9.373 2 4 7.373 4 14c0 9 12 24 12 24s12-15 12-24C28 7.373 22.627 2 16 2z"
          fill="#C97D1A" stroke="#fff" stroke-width="1.5"/>
    <ellipse cx="16" cy="15.5" rx="4.5" ry="3.5" fill="#fff" opacity="0.9"/>
    <circle cx="10.5" cy="10.5" r="2" fill="#fff" opacity="0.9"/>
    <circle cx="14" cy="8.5" r="2" fill="#fff" opacity="0.9"/>
    <circle cx="18" cy="8.5" r="2" fill="#fff" opacity="0.9"/>
    <circle cx="21.5" cy="10.5" r="2" fill="#fff" opacity="0.9"/>
  </svg>`,
  className: '',
  iconSize: [32, 40],
  iconAnchor: [16, 40],
  popupAnchor: [0, -42],
})

// ─── MapInteractionToggle ─────────────────────────────────────────────────────
// Inner component that disables/enables Leaflet interactions based on `inline`.

function MapInteractionToggle({ disabled }: { disabled: boolean }) {
  const map = useMap()

  useEffect(() => {
    if (disabled) {
      map.dragging.disable()
      map.scrollWheelZoom.disable()
      map.doubleClickZoom.disable()
      map.touchZoom.disable()
      map.boxZoom.disable()
      map.keyboard.disable()
    } else {
      map.dragging.enable()
      map.scrollWheelZoom.enable()
      map.doubleClickZoom.enable()
      map.touchZoom.enable()
      map.boxZoom.enable()
      map.keyboard.enable()
    }
  }, [disabled, map])

  return null
}

// ─── Props ────────────────────────────────────────────────────────────────────

export interface ParkMapProps {
  lat: number
  lng: number
  name: string
  /**
   * When true: map is half-vw square, all interactions disabled, tap opens fullscreen modal.
   * When false (default): full interactive map.
   */
  inline?: boolean
}

// ─── MapFullscreenModal ───────────────────────────────────────────────────────

function MapFullscreenModal({
  lat,
  lng,
  name,
  onClose,
}: {
  lat: number
  lng: number
  name: string
  onClose: () => void
}) {
  // Prevent body scroll while modal is open; Escape key closes
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleEscape = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', handleEscape)
    }
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col"
      style={{ backgroundColor: 'rgba(0,0,0,0.85)' }}
    >
      {/* Close bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-[color:var(--color-cloud)] border-b border-[color:var(--color-bone)]">
        <p className="text-sm font-semibold text-[color:var(--color-bark)] truncate">{name}</p>
        <button
          onClick={onClose}
          aria-label="Close map"
          className="text-[color:var(--color-mud)] hover:text-[color:var(--color-bark)] transition-colors"
        >
          <X size={20} aria-hidden />
        </button>
      </div>

      {/* Full-screen map */}
      <div className="flex-1">
        <MapContainer
          center={[lat, lng]}
          zoom={16}
          scrollWheelZoom={true}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://osm.org/copyright">OpenStreetMap</a>'
          />
          <Marker position={[lat, lng]} icon={PAW_ICON}>
            <Popup>{name}</Popup>
          </Marker>
        </MapContainer>
      </div>
    </div>
  )
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ParkMap({ lat, lng, name, inline = false }: ParkMapProps) {
  const [fullscreen, setFullscreen] = useState(false)
  const mapRef = useRef<LeafletMap | null>(null)

  if (inline) {
    return (
      <>
        {/* Half-vw 1:1 read-only inline map with tap-to-fullscreen */}
        <div
          className="relative cursor-pointer rounded-xl overflow-hidden border border-[color:var(--color-bone)]"
          style={{ width: '50vw', aspectRatio: '1 / 1', maxWidth: 280 }}
          onClick={() => setFullscreen(true)}
          role="button"
          aria-label={`Open ${name} map fullscreen`}
          tabIndex={0}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setFullscreen(true) }}
        >
          <MapContainer
            center={[lat, lng]}
            zoom={15}
            scrollWheelZoom={false}
            zoomControl={false}
            attributionControl={false}
            ref={mapRef}
            style={{ height: '100%', width: '100%' }}
          >
            <TileLayer
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Marker position={[lat, lng]} icon={PAW_ICON} />
            <MapInteractionToggle disabled={true} />
          </MapContainer>

          {/* Tap-to-expand overlay hint */}
          <div className="absolute bottom-1.5 right-1.5 bg-white/80 backdrop-blur-sm rounded-full p-1 pointer-events-none">
            <Expand size={14} className="text-[color:var(--color-mud)]" aria-hidden />
          </div>
        </div>

        {fullscreen && (
          <MapFullscreenModal
            lat={lat}
            lng={lng}
            name={name}
            onClose={() => setFullscreen(false)}
          />
        )}
      </>
    )
  }

  return (
    <MapContainer
      center={[lat, lng]}
      zoom={16}
      scrollWheelZoom={false}
      style={{ height: 320, width: '100%' }}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://osm.org/copyright">OpenStreetMap</a>'
      />
      <Marker position={[lat, lng]} icon={PAW_ICON}>
        <Popup>{name}</Popup>
      </Marker>
    </MapContainer>
  )
}
