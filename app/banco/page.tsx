import type { Metadata } from 'next'
import SiteHeader from '../components/SiteHeader'
import BankPanel from './BankPanel'

export const metadata: Metadata = { title: 'Panel del banco · DonAR' }

export default function Page() {
  return (
    <main className="wrap narrow">
      <SiteHeader />
      <BankPanel />
    </main>
  )
}
