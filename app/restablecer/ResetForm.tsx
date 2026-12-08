'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { authMessage, backend } from '@/lib/backend-browser'

export default function ResetForm() {
  const [state, setState] = useState<'form' | 'done'>('form')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const token = new URLSearchParams(location.search).get('token')
    if (!token) return setError('El link no es válido o ya se usó. Pedí uno nuevo desde "Ingresar".')
    const newPassword = String(new FormData(e.currentTarget).get('password') ?? '')
    setBusy(true)
    const { error } = await backend().auth.resetPassword({ token, newPassword })
    setBusy(false)
    if (error) return setError(authMessage(error))
    setState('done')
  }

  if (state === 'done') {
    return (
      <section className="card auth">
        <h1>Listo</h1>
        <p className="lead">Ya podés ingresar con tu contraseña nueva.</p>
        <Link className="btn" href="/ingresar">
          Ingresar
        </Link>
      </section>
    )
  }

  return (
    <section className="card auth">
      <h1>Elegí una contraseña nueva</h1>
      <form onSubmit={submit} className="form">
        <label className="field">
          <span>Contraseña nueva</span>
          <input name="password" type="password" required minLength={10} autoComplete="new-password" />
          <small className="muted">Al menos 10 caracteres.</small>
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn" disabled={busy}>
          {busy ? 'Un momento…' : 'Guardar'}
        </button>
      </form>
    </section>
  )
}
