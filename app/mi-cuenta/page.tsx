import type { Metadata } from 'next'
import SiteHeader from '../components/SiteHeader'
import Account from './Account'

export const metadata: Metadata = { title: 'Mi cuenta · DonAR' }

export default function Page() {
  return (
    <main className="wrap narrow">
      <SiteHeader />
      <Account />
    </main>
  )
}
