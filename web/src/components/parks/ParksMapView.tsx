// ParksMapView — multi-marker Leaflet map showing all parks.
// Lazy-load only (same as ParkMap — Leaflet accesses `window` at import time).
// Use: React.lazy(() => import('~/components/parks/ParksMapView'))

import { useEffect, useMemo } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Park } from './types'

// ─── Paw marker icon (shared with ParkMap) ──────────────────────────────────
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

// Blue dot for user location
const USER_ICON = L.divIcon({
  html: `<div style="width:14px;height:14px;background:#3b82f6;border:3px solid #fff;border-radius:50%;box-shadow:0 0 6px rgba(59,130,246,0.5);"></div>`,
  className: '',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
})

// ─── FitBounds helper ────────────────────────────────────────────────────────
function FitBoundsOnMount({ parks, userLat, userLng }: { parks: Park[]; userLat?: number; userLng?: number }) {
  const map = useMap()

  useEffect(() => {
    const points: [number, number][] = parks
      .filter(p => p.lat != null && p.lng != null)
      .map(p => [p.lat!, p.lng!])

    if (userLat != null && userLng != null) {
      points.push([userLat, userLng])
    }

    if (points.length === 0) return
    if (points.length === 1) {
      map.setView(points[0], 14)
      return
    }

    const bounds = L.latLngBounds(points.map(p => L.latLng(p[0], p[1])))
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 14 })
  }, [parks, userLat, userLng, map])

  return null
}

// ─── Props ───────────────────────────────────────────────────────────────────
export interface ParksMapViewProps {
  parks: Park[]
  userLat?: number
  userLng?: number
  onParkSelect: (parkId: string) => void
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function ParksMapView({ parks, userLat, userLng, onParkSelect }: ParksMapViewProps) {
  const geoParks = useMemo(() => parks.filter(p => p.lat != null && p.lng != null), [parks])

  // Default center: user location, or first park, or Austin TX
  const center: [number, number] = useMemo(() => {
    if (userLat != null && userLng != null) return [userLat, userLng]
    if (geoParks.length > 0) return [geoParks[0].lat!, geoParks[0].lng!]
    return [30.267, -97.743]
  }, [userLat, userLng, geoParks])

  return (
    <div className="rounded-2xl overflow-hidden border border-[color:var(--color-bone)]" style={{ height: 400 }}>
      <MapContainer
        center={center}
        zoom={13}
        scrollWheelZoom={true}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://osm.org/copyright">OpenStreetMap</a>'
        />
        <FitBoundsOnMount parks={geoParks} userLat={userLat} userLng={userLng} />

        {/* User location marker */}
        {userLat != null && userLng != null && (
          <Marker position={[userLat, userLng]} icon={USER_ICON}>
            <Popup>You are here</Popup>
          </Marker>
        )}

        {/* Park markers */}
        {geoParks.map(park => (
          <Marker
            key={park.id}
            position={[park.lat!, park.lng!]}
            icon={PAW_ICON}
            eventHandlers={{ click: () => onParkSelect(park.id) }}
          >
            <Popup>
              <button
                onClick={() => onParkSelect(park.id)}
                className="text-sm font-semibold text-[#C97D1A] hover:underline cursor-pointer bg-transparent border-none p-0"
              >
                {park.name}
              </button>
              {park.active_dog_count > 0 && (
                <span className="block text-xs text-gray-600 mt-0.5">
                  🐾 {park.active_dog_count} here now
                </span>
              )}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
}
