'use client'

import dynamic from 'next/dynamic'
import type { BankWithStock, Drive } from '@/lib/data'

// Leaflet lee `window` al importarse: se carga solo en el navegador.
const DonationMap = dynamic(() => import('./DonationMap'), {
  ssr: false,
  loading: () => <div className="map map-loading" aria-hidden="true" />,
})

export default function MapLoader(props: { banks: BankWithStock[]; drives: Drive[] }) {
  return <DonationMap {...props} />
}
