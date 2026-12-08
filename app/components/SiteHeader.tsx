import Link from 'next/link'
import AccountLink from './AccountLink'

export default function SiteHeader() {
  return (
    <header className="top">
      <Link href="/" className="brand" aria-label="DonAR, inicio">
        <span className="drop" aria-hidden="true" />
        DonAR
      </Link>
      <AccountLink />
    </header>
  )
}
