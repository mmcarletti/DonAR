import type { Metadata } from 'next'
import SiteHeader from '../components/SiteHeader'
import ResetForm from './ResetForm'

export const metadata: Metadata = { title: 'Nueva contraseña · DonAR' }

export default function Page() {
  return (
    <main className="wrap narrow">
      <SiteHeader />
      <ResetForm />
    </main>
  )
}
