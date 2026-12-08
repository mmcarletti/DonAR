'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { backend } from '@/lib/backend-browser'

// En la cabecera de todas las páginas: crea el cliente (lo que canjea el código de los links
// de mail) y muestra "Ingresar" o "Mi cuenta" según haya sesión.
export default function AccountLink() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null)

  useEffect(() => {
    let alive = true
    backend()
      .auth.getSession()
      .then(({ data }) => alive && setSignedIn(Boolean(data.session)))
      .catch(() => alive && setSignedIn(false))
    return () => {
      alive = false
    }
  }, [])

  if (signedIn === null) return <span className="account-link" aria-hidden="true" />
  return (
    <Link className="account-link" href={signedIn ? '/mi-cuenta' : '/ingresar'}>
      {signedIn ? 'Mi cuenta' : 'Ingresar'}
    </Link>
  )
}
