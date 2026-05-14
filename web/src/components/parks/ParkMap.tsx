// ParkMap — lazy-loaded Leaflet map for park detail page.
// Must NOT be imported statically in SSR-rendered modules: Leaflet accesses
// `window` at module init time and will crash the CF Worker SSR pass.
// Use React.lazy(() => import('~/components/parks/ParkMap')) at call sites.

import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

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

// ─── Props ────────────────────────────────────────────────────────────────────

export interface ParkMapProps {
  lat: number
  lng: number
  name: string
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ParkMap({ lat, lng, name }: ParkMapProps) {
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
