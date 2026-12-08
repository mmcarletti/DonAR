'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { authMessage, backend } from '@/lib/backend-browser'

type Mode = 'signup' | 'signin' | 'reset' | 'sent' | 'reset-sent'

export default function AuthForm() {
  const router = useRouter()
  const verified = useSearchParams().get('verificado') === '1'
  const [mode, setMode] = useState<Mode>(verified ? 'signin' : 'signup')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')

  // Si ya hay sesión (por ejemplo, el link del mail la abrió), directo a la cuenta.
  useEffect(() => {
    backend()
      .auth.getSession()
      .then(({ data }) => {
        if (data.session) router.replace('/mi-cuenta')
      })
  }, [router])

  function go(next: Mode) {
    setError('')
    setMode(next)
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const mail = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    setEmail(mail)
    setBusy(true)
    setError('')
    const auth = backend().auth
    try {
      if (mode === 'signup') {
        const { data, error } = await auth.signUp.email({
          email: mail,
          password,
          name: String(form.get('name') ?? '').trim(),
          callbackURL: `${location.origin}/ingresar?verificado=1`,
        })
        if (error) return setError(authMessage(error))
        if (data?.session) return router.push('/mi-cuenta')
        return setMode('sent') // hay que confirmar el mail
      }
      if (mode === 'signin') {
        const { error } = await auth.signIn.email({ email: mail, password })
        if (error) return setError(authMessage(error))
        return router.push('/mi-cuenta')
      }
      if (mode === 'reset') {
        const { error } = await auth.requestPasswordReset({ email: mail, redirectTo: `${location.origin}/restablecer` })
        if (error && error.status === 0) return setError(authMessage(error))
        return setMode('reset-sent') // la respuesta es la misma exista o no la cuenta
      }
    } finally {
      setBusy(false)
    }
  }

  if (mode === 'sent' || mode === 'reset-sent') {
    return (
      <section className="card auth">
        <h1>Revisá tu mail</h1>
        <p className="lead">
          {mode === 'sent'
            ? `Te mandamos un link a ${email} para confirmar tu cuenta. Abrilo desde este mismo dispositivo y seguís desde ahí.`
            : `Si hay una cuenta con ${email}, te mandamos un link para elegir una contraseña nueva.`}
        </p>
        <p className="muted small">¿No llega? Fijate en spam o esperá un minuto antes de pedir otro.</p>
        <button className="btn-link" onClick={() => go('signin')}>
          Volver a ingresar
        </button>
      </section>
    )
  }

  const title = { signup: 'Sumate como donante', signin: 'Ingresar', reset: 'Recuperar la contraseña' }[mode]

  return (
    <section className="card auth">
      <h1>{title}</h1>
      {verified && mode === 'signin' && (
        <p className="callout callout-ok" role="status">
          Tu mail quedó confirmado. Ingresá para completar tu perfil.
        </p>
      )}
      {mode === 'signup' && (
        <p className="lead">
          Te avisamos cuando falte tu grupo cerca tuyo y te recordamos cuándo podés volver a donar.
        </p>
      )}

      <form onSubmit={submit} className="form" noValidate={false}>
        {mode === 'signup' && (
          <label className="field">
            <span>Tu nombre</span>
            <input name="name" autoComplete="given-name" required maxLength={60} />
          </label>
        )}
        <label className="field">
          <span>Mail</span>
          <input name="email" type="email" autoComplete="email" required defaultValue={email} />
        </label>
        {mode !== 'reset' && (
          <label className="field">
            <span>Contraseña</span>
            <input
              name="password"
              type="password"
              required
              minLength={mode === 'signup' ? 10 : undefined}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            />
            {mode === 'signup' && <small className="muted">Al menos 10 caracteres.</small>}
          </label>
        )}

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button className="btn" disabled={busy}>
          {busy ? 'Un momento…' : { signup: 'Crear cuenta', signin: 'Ingresar', reset: 'Mandarme el link' }[mode]}
        </button>
      </form>

      <div className="auth-switch">
        {mode === 'signup' && (
          <p>
            ¿Ya tenés cuenta?{' '}
            <button className="btn-link" onClick={() => go('signin')}>
              Ingresá
            </button>
          </p>
        )}
        {mode === 'signin' && (
          <>
            <p>
              ¿Primera vez?{' '}
              <button className="btn-link" onClick={() => go('signup')}>
                Creá tu cuenta
              </button>
            </p>
            <p>
              <button className="btn-link" onClick={() => go('reset')}>
                Me olvidé la contraseña
              </button>
            </p>
          </>
        )}
        {mode === 'reset' && (
          <p>
            <button className="btn-link" onClick={() => go('signin')}>
              Volver a ingresar
            </button>
          </p>
        )}
      </div>
    </section>
  )
}
