'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { backend } from '@/lib/backend-browser'
import { showGroup, type BloodGroup, type StockLevel } from '@/lib/blood'
import { formatDate, formatDateTime, formatTime, todayInCordoba } from '@/lib/format'

type Bank = { id: number; name: string; city: string; is_demo: boolean }
type Stock = { id: number; blood_group: BloodGroup; level: StockLevel; updated_at: string }
type Appointment = { id: number; donor_id: string; slot_at: string; status: 'reservado' | 'cancelado' | 'asistio' | 'no_asistio' }
type DonorInfo = { user_id: string; display_name: string; blood_group: BloodGroup | null }
type Donation = { id: number; donor_id: string; donated_on: string; used_at: string | null }

type Loaded = {
  banks: Bank[]
  bank: Bank
  stock: Stock[]
  appointments: Appointment[]
  donations: Donation[]
  donors: Record<string, DonorInfo>
}
type State = { kind: 'loading' } | { kind: 'not-staff' } | { kind: 'error' } | ({ kind: 'ready' } & Loaded)

const LEVELS: { value: StockLevel; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'bajo', label: 'Bajo' },
  { value: 'critico', label: 'Crítico' },
]
const ORDER: BloodGroup[] = ['0-', '0+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']

// Inicio del día de hoy en Córdoba (UTC-3, sin horario de verano), en ISO.
const startOfToday = () => `${todayInCordoba()}T00:00:00-03:00`

async function load(bankId?: number): Promise<State | 'signed-out'> {
  const db = backend()
  const { data: s } = await db.auth.getSession()
  const user = s.session?.user
  if (!user) return 'signed-out'

  const staff = await db.from('bank_staff').select('bank:blood_banks(id, name, city, is_demo)').eq('user_id', user.id)
  if (staff.error) return { kind: 'error' }
  const banks = (staff.data as unknown as { bank: Bank }[]).map((r) => r.bank).sort((a, b) => a.name.localeCompare(b.name))
  if (banks.length === 0) return { kind: 'not-staff' }
  const bank = banks.find((b) => b.id === bankId) ?? banks[0]

  const [stock, appts, donations] = await Promise.all([
    db.from('blood_stock').select('id, blood_group, level, updated_at').eq('bank_id', bank.id),
    db
      .from('appointments')
      .select('id, donor_id, slot_at, status')
      .eq('bank_id', bank.id)
      .gte('slot_at', startOfToday())
      .neq('status', 'cancelado')
      .order('slot_at')
      .limit(60),
    db.from('donations').select('id, donor_id, donated_on, used_at').eq('bank_id', bank.id).order('donated_on', { ascending: false }).limit(30),
  ])
  if (stock.error || appts.error || donations.error) return { kind: 'error' }

  const ids = [...new Set([...appts.data.map((a) => a.donor_id), ...donations.data.map((d) => d.donor_id)])]
  const donors: Record<string, DonorInfo> = {}
  if (ids.length) {
    const res = await db.from('donors').select('user_id, display_name, blood_group').in('user_id', ids)
    if (res.error) return { kind: 'error' }
    for (const d of res.data) donors[d.user_id] = d
  }

  return {
    kind: 'ready',
    banks,
    bank,
    stock: (stock.data as Stock[]).sort((a, b) => ORDER.indexOf(a.blood_group) - ORDER.indexOf(b.blood_group)),
    appointments: appts.data as Appointment[],
    donations: donations.data,
    donors,
  }
}

export default function BankPanel() {
  const router = useRouter()
  const [state, setState] = useState<State>({ kind: 'loading' })
  const [bankId, setBankId] = useState<number | undefined>()
  const [notice, setNotice] = useState('')

  const apply = useCallback(
    (s: State | 'signed-out') => {
      if (s === 'signed-out') router.replace('/ingresar')
      else setState(s)
    },
    [router],
  )

  useEffect(() => {
    let alive = true
    load(bankId).then((s) => alive && apply(s))
    return () => {
      alive = false
    }
  }, [bankId, apply])

  const refresh = useCallback(async () => apply(await load(bankId)), [bankId, apply])

  if (state.kind === 'loading') return <p className="muted">Cargando el panel…</p>
  if (state.kind === 'error') return <p className="form-error">No pudimos cargar el panel. Probá de nuevo en un rato.</p>
  if (state.kind === 'not-staff') {
    return (
      <section className="card">
        <h1>Panel del banco</h1>
        <p className="lead">
          Esta sección es para el personal de los bancos de sangre. Tu cuenta no está asociada a ningún banco.
        </p>
        <p className="muted">
          Si trabajás en un banco de sangre y querés usar DonAR, pedile al administrador que asocie tu cuenta.
        </p>
        <p className="delete-row">
          <Link href="/mi-cuenta">Volver a mi cuenta</Link>
        </p>
      </section>
    )
  }

  const { bank, banks } = state

  async function signOut() {
    await backend().auth.signOut()
    router.replace('/')
  }

  async function act(fn: () => PromiseLike<{ error: unknown }>, ok: string) {
    const { error } = await fn()
    setNotice(error ? 'No se pudo guardar. Probá de nuevo.' : ok)
    await refresh()
  }

  return (
    <div className="stack">
      <section className="account-hero">
        <div>
          <p className="muted small-inline">Panel del banco</p>
          <h1>{bank.name}</h1>
          <p className="small-inline">
            <Link href="/mi-cuenta">Mi cuenta</Link> ·{' '}
            <button className="btn-link" onClick={signOut}>
              Cerrar sesión
            </button>
          </p>
        </div>
        {banks.length > 1 && (
          <label className="picker">
            <span>Banco</span>
            <select value={bank.id} onChange={(e) => setBankId(Number(e.target.value))}>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      {notice && (
        <p className="callout callout-ok" role="status">
          {notice}
        </p>
      )}

      <StockEditor
        bank={bank}
        stock={state.stock}
        onSet={(row, level) =>
          act(
            () => backend().from('blood_stock').update({ level }).eq('id', row.id),
            `${showGroup(row.blood_group)} quedó en "${LEVELS.find((l) => l.value === level)!.label}". Ya se ve en la portada.`,
          )
        }
      />

      <Appointments
        appointments={state.appointments}
        donors={state.donors}
        onDonated={(a) =>
          act(async () => {
            const up = await backend().from('appointments').update({ status: 'asistio' }).eq('id', a.id)
            if (up.error) return up
            return backend()
              .from('donations')
              .insert({ donor_id: a.donor_id, bank_id: bank.id, donated_on: todayInCordoba(new Date(a.slot_at)), self_reported: false })
          }, 'Donación registrada. El donante ya ve cuándo puede volver.')
        }
        onNoDonation={(a) =>
          act(() => backend().from('appointments').update({ status: 'asistio' }).eq('id', a.id), 'Marcado: vino pero no donó.')
        }
        onNoShow={(a) =>
          act(() => backend().from('appointments').update({ status: 'no_asistio' }).eq('id', a.id), 'Marcado: no vino.')
        }
      />

      <Donations
        donations={state.donations}
        donors={state.donors}
        onUsed={(d) =>
          act(
            () => backend().from('donations').update({ used_at: new Date().toISOString() }).eq('id', d.id),
            'Listo: el donante va a ver que su sangre ayudó.',
          )
        }
      />
    </div>
  )
}

function StockEditor({ bank, stock, onSet }: { bank: Bank; stock: Stock[]; onSet: (row: Stock, level: StockLevel) => void }) {
  const last = stock.reduce((m, s) => (s.updated_at > m ? s.updated_at : m), '')
  return (
    <section className="card" aria-labelledby="stock-title">
      <div className="card-head">
        <h2 id="stock-title">Stock por grupo</h2>
        {last && <p className="muted small-inline">Actualizado {formatDateTime(last)}</p>}
      </div>
      <p className="muted small-inline">Lo que marques acá se publica al instante en la portada y define a quién avisamos.</p>
      {bank.is_demo && (
        <p className="demo-note">
          Este banco figura con <strong>datos de demostración</strong> en la portada. Cuando empiecen a cargar el stock
          real, el administrador saca esa etiqueta.
        </p>
      )}
      <ul className="stock-editor">
        {stock.map((s) => (
          <li key={s.id}>
            <span className="stock-group">{showGroup(s.blood_group)}</span>
            <div className="segmented" role="radiogroup" aria-label={`Nivel de ${showGroup(s.blood_group)}`}>
              {LEVELS.map((l) => (
                <button
                  key={l.value}
                  role="radio"
                  aria-checked={s.level === l.value}
                  className={`seg seg-${l.value} ${s.level === l.value ? 'on' : ''}`}
                  onClick={() => s.level !== l.value && onSet(s, l.value)}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Appointments({
  appointments,
  donors,
  onDonated,
  onNoDonation,
  onNoShow,
}: {
  appointments: Appointment[]
  donors: Record<string, DonorInfo>
  onDonated: (a: Appointment) => void
  onNoDonation: (a: Appointment) => void
  onNoShow: (a: Appointment) => void
}) {
  const today = todayInCordoba()
  const byDay = new Map<string, Appointment[]>()
  for (const a of appointments) {
    const day = todayInCordoba(new Date(a.slot_at))
    byDay.set(day, [...(byDay.get(day) ?? []), a])
  }

  return (
    <section className="card" aria-labelledby="appts-title">
      <h2 id="appts-title">Turnos</h2>
      {appointments.length === 0 ? (
        <p className="muted">No hay turnos reservados desde hoy.</p>
      ) : (
        [...byDay].map(([day, list]) => (
          <div key={day} className="appt-day">
            <h3>{day === today ? 'Hoy' : formatDate(day, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
            <ul className="appts">
              {list.map((a) => {
                const d = donors[a.donor_id]
                return (
                  <li key={a.id}>
                    <span className="appt-time">{formatTime(a.slot_at)}</span>
                    <span className="appt-who">
                      {d?.display_name ?? 'Donante'}
                      <span className="muted"> · {d?.blood_group ? showGroup(d.blood_group) : 'grupo sin cargar'}</span>
                    </span>
                    {a.status === 'reservado' && day > today ? (
                      <span className="pill pill-reservado">Reservado</span>
                    ) : a.status === 'reservado' ? (
                      <span className="actions">
                        <button className="btn small" onClick={() => onDonated(a)}>
                          Donó
                        </button>
                        <button className="btn-ghost small" onClick={() => onNoDonation(a)}>
                          Vino, no donó
                        </button>
                        <button className="btn-ghost small" onClick={() => onNoShow(a)}>
                          No vino
                        </button>
                      </span>
                    ) : (
                      <span className={`pill pill-${a.status}`}>{a.status === 'asistio' ? 'Vino' : 'No vino'}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))
      )}
    </section>
  )
}

function Donations({
  donations,
  donors,
  onUsed,
}: {
  donations: Donation[]
  donors: Record<string, DonorInfo>
  onUsed: (d: Donation) => void
}) {
  return (
    <section className="card" aria-labelledby="dons-title">
      <h2 id="dons-title">Donaciones registradas</h2>
      <p className="muted small-inline">
        Cuando una unidad se use, marcala: el donante recibe un &ldquo;tu sangre ayudó&rdquo;, que es lo que más motiva a volver.
      </p>
      {donations.length === 0 ? (
        <p className="muted">Todavía no registraron donaciones en DonAR.</p>
      ) : (
        <ul className="donations">
          {donations.map((d) => (
            <li key={d.id}>
              <div>
                <p className="d-date">{donors[d.donor_id]?.display_name ?? 'Donante'}</p>
                <p className="muted small-inline">
                  {formatDate(d.donated_on)}
                  {donors[d.donor_id]?.blood_group ? ` · ${showGroup(donors[d.donor_id].blood_group!)}` : ''}
                </p>
              </div>
              {d.used_at ? (
                <span className="helped">Usada</span>
              ) : (
                <button className="btn-link" onClick={() => onUsed(d)}>
                  Marcar como usada
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
