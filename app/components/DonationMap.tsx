'use client'

import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import { latLngBounds } from 'leaflet'
import type { BankWithStock, Drive } from '@/lib/data'
import { directionsUrl, formatDateTime } from '@/lib/format'

// Colores directos: la clase CSS en pathOptions no siempre llega al SVG en el build de producción.
const BANK = { color: '#ffffff', weight: 3, fillColor: '#c8283a', fillOpacity: 1 }
const DRIVE = { color: '#ffffff', weight: 2, fillColor: '#0b6e86', fillOpacity: 0.9 }

function FitAll({ points }: { points: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (points.length) map.fitBounds(latLngBounds(points), { padding: [28, 28], maxZoom: 13 })
  }, [map, points])
  return null
}

export default function DonationMap({ banks, drives }: { banks: BankWithStock[]; drives: Drive[] }) {
  const points: [number, number][] = [...banks.map((b) => [b.lat, b.lng]), ...drives.map((d) => [d.lat, d.lng])] as [
    number,
    number,
  ][]

  return (
    <MapContainer center={[-31.42, -64.19]} zoom={10} scrollWheelZoom={false} className="map" attributionControl>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitAll points={points} />
      {drives.map((d) => (
        <CircleMarker
          key={`d${d.id}`}
          center={[d.lat, d.lng]}
          radius={8}
          pathOptions={DRIVE}
        >
          <Popup>
            <strong>Colecta · {formatDateTime(d.starts_at)}</strong>
            <br />
            {d.place_name}
            <br />
            {d.address}, {d.city}
            <br />
            <a href={directionsUrl(d.lat, d.lng)} target="_blank" rel="noreferrer">
              Cómo llegar
            </a>
          </Popup>
        </CircleMarker>
      ))}
      {banks.map((b) => (
        <CircleMarker key={`b${b.id}`} center={[b.lat, b.lng]} radius={11} pathOptions={BANK}>
          <Popup>
            <strong>{b.name}</strong>
            <br />
            {b.address}, {b.city}
            {b.appointment_channel && (
              <>
                <br />
                Turnos: {b.appointment_channel}
              </>
            )}
            <br />
            <a href={directionsUrl(b.lat, b.lng)} target="_blank" rel="noreferrer">
              Cómo llegar
            </a>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  )
}
