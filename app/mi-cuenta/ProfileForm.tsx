'use client'

import { useState, type FormEvent } from 'react'
import { BLOOD_GROUPS, PROVINCES, showGroup, type BloodGroup } from '@/lib/blood'
import type { Tables } from '@/lib/db.types'

export type Donor = Tables<'donors'>
export type ProfileInput = Pick<Donor, 'display_name' | 'blood_group' | 'sex' | 'province' | 'city' | 'notify_by_email'>

export default function ProfileForm({
  initial,
  defaultName,
  withConsent,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Donor | null
  defaultName?: string
  withConsent: boolean
  submitLabel: string
  onSubmit: (p: ProfileInput) => Promise<string | null> // devuelve un error para mostrar, o null
  onCancel?: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const sex = String(f.get('sex') ?? '')
    setBusy(true)
    setError('')
    const err = await onSubmit({
      display_name: String(f.get('display_name') ?? '').trim(),
      blood_group: (String(f.get('blood_group') ?? '') || null) as BloodGroup | null,
      sex: sex === 'F' || sex === 'M' ? sex : null,
      province: String(f.get('province') ?? ''),
      city: String(f.get('city') ?? '').trim(),
      notify_by_email: f.get('notify') === 'on',
    })
    setBusy(false)
    if (err) setError(err)
  }

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span>Cómo te llamamos</span>
        <input name="display_name" required maxLength={60} defaultValue={initial?.display_name ?? defaultName ?? ''} />
      </label>

      <label className="field">
        <span>Grupo sanguíneo</span>
        <select name="blood_group" defaultValue={initial?.blood_group ?? ''}>
          <option value="">Todavía no lo sé</option>
          {BLOOD_GROUPS.map((g) => (
            <option key={g} value={g}>
              {showGroup(g)}
            </option>
          ))}
        </select>
        <small className="muted">Si no lo sabés, te lo dicen en el banco cuando donás. Lo podés cargar después.</small>
      </label>

      <fieldset className="field">
        <legend>Sexo (opcional)</legend>
        <div className="radios">
          <label>
            <input type="radio" name="sex" value="F" defaultChecked={initial?.sex === 'F'} /> Mujer
          </label>
          <label>
            <input type="radio" name="sex" value="M" defaultChecked={initial?.sex === 'M'} /> Varón
          </label>
          <label>
            <input type="radio" name="sex" value="" defaultChecked={!initial?.sex} /> Prefiero no decir
          </label>
        </div>
        <small className="muted">
          Solo lo usamos para el máximo de donaciones por año: 4 para varones y 3 para mujeres. Si no lo decís,
          usamos 3.
        </small>
      </fieldset>

      <div className="row">
        <label className="field">
          <span>Provincia</span>
          <select name="province" required defaultValue={initial?.province ?? 'Córdoba'}>
            {PROVINCES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Ciudad o localidad</span>
          <input name="city" required maxLength={80} defaultValue={initial?.city ?? ''} autoComplete="address-level2" />
        </label>
      </div>
      <small className="muted">Solo tu zona, nunca tu dirección: alcanza para saber qué bancos te quedan cerca.</small>

      <label className="check">
        <input type="checkbox" name="notify" defaultChecked={initial?.notify_by_email ?? true} />
        <span>Quiero recibir mails cuando falte mi grupo cerca o cuando ya pueda volver a donar.</span>
      </label>

      {withConsent && (
        <label className="check consent">
          <input type="checkbox" name="consent" required />
          <span>
            Acepto que DonAR guarde estos datos para avisarme y recordarme cuándo puedo donar. Puedo borrarlos cuando
            quiera desde mi cuenta. Entiendo que DonAR no reemplaza la evaluación médica: si puedo donar lo decide el
            banco de sangre.
          </span>
        </label>
      )}

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      <div className="actions">
        <button className="btn" disabled={busy}>
          {busy ? 'Guardando…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn-ghost" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  )
}
