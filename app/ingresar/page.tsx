import type { Metadata } from 'next'
import { Suspense } from 'react'
import SiteHeader from '../components/SiteHeader'
import AuthForm from './AuthForm'

export const metadata: Metadata = { title: 'Ingresar · DonAR' }

export default function Page() {
  return (
    <main className="wrap narrow">
      <SiteHeader />
      <Suspense fallback={<p className="muted">Cargando…</p>}>
        <AuthForm />
      </Suspense>
    </main>
  )
}
