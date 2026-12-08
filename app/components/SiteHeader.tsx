import Link from 'next/link'
import AccountLink from './AccountLink'

export default function SiteHeader() {
  return (
    <header className="top">
      <Link href="/" className="brand" aria-label="DonAR, inicio">
        <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M16 3c-4.6 6.4-9 11.6-9 17a9 9 0 0 0 18 0c0-5.4-4.4-10.6-9-17z" fill="currentColor" />
          <path d="M16 15v10M11 20h10" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
        <span>
          DonAR
          <small>Donación voluntaria de sangre</small>
        </span>
      </Link>
      <AccountLink />
    </header>
  )
}
