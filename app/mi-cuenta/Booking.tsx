'use client'

import { useState, type FormEvent } from 'react'
import { backend } from '@/lib/backend-browser'
import { formatDate, formatTime, todayInCordoba } from '@/lib/format'

export type BankOption = { id: number; name: string; is_demo: boolean; appointment_channel: string | null }
export type MyAppointment = { id: number; slot_at: string; bank: { name: string; address: string; city: string } }

// Horario de turnos que publica el Banco de Sangre de Córdoba: lunes a viernes, de 8 a 13.
const SLOTS = ['08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30']

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export default function Booking({
  banks,
  appointment,
  earliest,
  onChange,
}: {
  banks: BankOption[]
  appointment: MyAppointment | null
  earliest: string // primer día en que puede donar (AAAA-MM-DD)
  onChange: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [bankId, setBankId] = useState(banks[0]?.id ?? 0)
  const today = todayInCordoba()
  const min = [addDays(today, 1), earliest].sort()[1]
  const max = addDays(today, 30)
  const bank = banks.find((b) => b.id === bankId)

  async function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const day = String(f.get('day') ?? '')
    const time = String(f.get('time') ?? '')
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay()
    if (!day || day < min || day > max) return setError('Elegí un día dentro de las fechas disponibles.')
    if (weekday === 0 || weekday === 6) return setError('El banco da turnos de lunes a viernes.')
    setBusy(true)
    const { error } = await backend()
      .from('appointments')
      .insert({ bank_id: bankId, slot_at: `${day}T${time}:00-03:00` })
    setBusy(false)
    if (error) {
      return setError(
        error.code === '23505' || /conflict/i.test(error.message ?? '')
          ? 'Ya tenés un turno reservado. Cancelalo antes de pedir otro.'
          : 'No pudimos reservar el turno. Probá de nuevo.',
      )
    }
    setError('')
    setOpen(false)
    await onChange()
  }

  async function cancel() {
    if (!appointment) return
    const { error } = await backend().from('appointments').update({ status: 'cancelado' }).eq('id', appointment.id)
    if (error) return setError('No pudimos cancelar el turno.')
    await onChange()
  }

  if (appointment) {
    return (
      <section className="card turn" aria-labelledby="turn-title">
        <h2 id="turn-title">Tu turno</h2>
        <p className="next-big">
          {capitalize(formatDate(todayInCordoba(new Date(appointment.slot_at)), { weekday: 'long', day: 'numeric', month: 'long' }))},{' '}
          {formatTime(appointment.slot_at)}
        </p>
        <p className="muted">
          {appointment.bank.name} · {appointment.bank.address}, {appointment.bank.city}
        </p>
        <p className="muted small-inline">Llevá tu DNI y desayuná normalmente.</p>
        {error && <p className="form-error">{error}</p>}
        <p>
          <button className="btn-link danger" onClick={cancel}>
            Cancelar el turno
          </button>
        </p>
      </section>
    )
  }

  if (banks.length === 0) return null

  return (
    <section className="card" aria-labelledby="book-title">
      <div className="card-head">
        <h2 id="book-title">Reservar un turno</h2>
        {!open && (
          <button className="btn-link" onClick={() => setOpen(true)}>
            Elegir día y hora
          </button>
        )}
      </div>
      {!open && <p className="muted">Reservá en un banco de tu provincia. Podés cancelarlo cuando quieras.</p>}
      {open && (
        <form className="form" onSubmit={book}>
          {banks.length > 1 && (
            <label className="field">
              <span>Banco</span>
              <select value={bankId} onChange={(e) => setBankId(Number(e.target.value))}>
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {bank?.is_demo && (
            <p className="demo-note">
              <strong>Turno de demostración.</strong> Este banco todavía no recibe turnos por DonAR
              {bank.appointment_channel ? `: hoy los da por ${bank.appointment_channel}` : ''}.
            </p>
          )}
          <div className="row">
            <label className="field">
              <span>Día (lunes a viernes)</span>
              <input type="date" name="day" required min={min} max={max} defaultValue={min} />
            </label>
            <label className="field">
              <span>Hora</span>
              <select name="time" defaultValue="09:00">
                {SLOTS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          {earliest > today && (
            <small className="muted">Las fechas arrancan el {formatDate(earliest)}, cuando ya podés volver a donar.</small>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button className="btn" disabled={busy}>
              {busy ? 'Reservando…' : 'Reservar'}
            </button>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
