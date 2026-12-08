import type { Metadata, Viewport } from 'next'
import { Figtree } from 'next/font/google'
import './globals.css'

const sans = Figtree({ variable: '--font-sans', subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'DonAR · Doná sangre donde hace falta',
  description:
    'Qué grupos sanguíneos faltan hoy en tu provincia, dónde donar y las próximas colectas. Donación voluntaria y habitual en Argentina.',
}

export const viewport: Viewport = {
  themeColor: '#ffffff',
  colorScheme: 'light',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="es-AR" className={sans.variable}>
      <body>{children}</body>
    </html>
  )
}
