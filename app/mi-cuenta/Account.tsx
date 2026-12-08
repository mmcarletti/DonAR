'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { backend } from '@/lib/backend-browser'
import { showGroup, type StockLevel } from '@/lib/blood'
import { daysBetween, formatDate, todayInCordoba } from '@/lib/format'
import Booking, { type BankOption, type MyAppointment } from './Booking'
import ProfileForm, { type Donor, type ProfileInput } from './ProfileForm'

type Next = { last_donated_on: string | null; donations_last_year: number; yearly_max: number; next_possible_on: string }
type Donation = {
  id: number
  donated_on: string
  self_reported: boolean
  used_at: string | null
  bank: { name: string } | null
}
type Need = { level: StockLevel; bank: { name: string } }

type State =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'onboarding'; userId: string; name: string }
  | {
      kind: 'ready'
      userId: string
      donor: Donor
      next: Next
      donations: Donation[]
      needs: Need[]
      banks: BankOption[]
      appointment: MyAppointment | null
      isStaff: boolean
    }

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

const SAVE_ERROR = 'No pudimos guardar. Probá de nuevo en un rato.'

async function load(): Promise<State | 'signed-out'> {
  const db = backend()
  const { data: s } = await db.auth.getSession()
  const user = s.session?.user
  if (!user) return 'signed-out'

  const donorRes = await db.from('donors').select('*').eq('user_id', user.id).maybeSingle()
  if (donorRes.error) return { kind: 'error', message: 'No pudimos cargar tu cuenta.' }
  if (!donorRes.data) return { kind: 'onboarding', userId: user.id, name: user.name ?? '' }
  const donor = donorRes.data

  const [next, donations, needs, banks, appointment, staff] = await Promise.all([
    db.rpc('my_next_donation').single(),
    db
      .from('donations')
      .select('id, donated_on, self_reported, used_at, bank:blood_banks(name)')
      .eq('donor_id', user.id)
      .order('donated_on', { ascending: false }),
    donor.blood_group
      ? db
          .from('blood_stock')
          .select('level, bank:blood_banks!inner(name, province)')
          .eq('blood_group', donor.blood_group)
          .eq('bank.province', donor.province)
          .neq('level', 'normal')
      : Promise.resolve({ data: [], error: null }),
    db.from('blood_banks').select('id, name, is_demo, appointment_channel').eq('province', donor.province).order('name'),
    db
      .from('appointments')
      .select('id, slot_at, bank:blood_banks(name, address, city)')
      .eq('donor_id', user.id)
      .eq('status', 'reservado')
      .gte('slot_at', new Date().toISOString())
      .maybeSingle(),
    db.from('bank_staff').select('bank_id').eq('user_id', user.id).limit(1),
  ])
  if (next.error || donations.error || needs.error || banks.error || appointment.error || staff.error)
    return { kind: 'error', message: 'No pudimos cargar tu cuenta.' }
  return {
    kind: 'ready',
    userId: user.id,
    donor,
    next: next.data as Next,
    donations: donations.data as unknown as Donation[],
    needs: needs.data as unknown as Need[],
    banks: banks.data,
    appointment: appointment.data as unknown as MyAppointment | null,
    isStaff: staff.data.length > 0,
  }
}

export default function Account() {
  const router = useRouter()
  const [state, setState] = useState<State>({ kind: 'loading' })

  const refresh = useCallback(async () => {
    const s = await load()
    if (s === 'signed-out') router.replace('/ingresar')
    else setState(s)
  }, [router])

  useEffect(() => {
    let alive = true
    load().then((s) => {
      if (!alive) return
      if (s === 'signed-out') router.replace('/ingresar')
      else setState(s)
    })
    return () => {
      alive = false
    }
  }, [router])

  async function signOut() {
    await backend().auth.signOut()
    router.replace('/')
  }

  if (state.kind === 'loading') return <p className="muted">Cargando tu cuenta…</p>
  if (state.kind === 'error') return <p className="form-error">{state.message}</p>

  if (state.kind === 'onboarding') {
    return (
      <section className="card">
        <h1>Tu perfil de donante</h1>
        <p className="lead">Con esto te mostramos si falta tu grupo cerca tuyo y calculamos cuándo podés volver a donar.</p>
        <ProfileForm
          withConsent
          defaultName={state.name}
          submitLabel="Guardar y seguir"
          onSubmit={async (p) => {
            const { error } = await backend().from('donors').insert(p)
            if (error) return SAVE_ERROR
            await refresh()
            return null
          }}
        />
        <p className="delete-row">
          <button className="btn-link" onClick={signOut}>
            Cerrar sesión
          </button>
        </p>
      </section>
    )
  }

  return <Dashboard {...state} onChange={refresh} onSignOut={signOut} />
}

function Dashboard({
  userId,
  donor,
  next,
  donations,
  needs,
  banks,
  appointment,
  isStaff,
  onChange,
  onSignOut,
}: Extract<State, { kind: 'ready' }> & { onChange: () => Promise<void>; onSignOut: () => void }) {
  const [editing, setEditing] = useState(false)
  const today = todayInCordoba()
  const canDonate = next.next_possible_on <= today
  const waitDays = daysBetween(today, next.next_possible_on)
  const urgent = needs.filter((n) => n.level === 'critico')

  return (
    <div className="stack">
      <section className="account-hero">
        <h1>Hola, {donor.display_name}</h1>
        {donor.blood_group ? (
          <p className="badge-group" aria-label={`Grupo ${showGroup(donor.blood_group)}`}>
            {showGroup(donor.blood_group)}
          </p>
        ) : (
          <p className="muted">Todavía no cargaste tu grupo.</p>
        )}
      </section>

      <section className={`card next ${canDonate ? 'next-ready' : ''}`} aria-labelledby="next-title">
        <h2 id="next-title">{canDonate ? 'Ya podés donar' : 'Cuándo podés volver a donar'}</h2>
        {canDonate ? (
          <p className="next-big">Hoy mismo</p>
        ) : (
          <p className="next-big">
            {capitalize(formatDate(next.next_possible_on, { weekday: 'long', day: 'numeric', month: 'long' }))}
            <span className="next-sub">en {waitDays} {waitDays === 1 ? 'día' : 'días'}</span>
          </p>
        )}
        <p className="muted">
          {next.last_donated_on
            ? `Última donación: ${formatDate(next.last_donated_on)}. `
            : 'Todavía no registraste ninguna donación. '}
          En los últimos 12 meses: {next.donations_last_year} de {next.yearly_max}.
        </p>

        {canDonate && needs.length > 0 && (
          <p className={`callout ${urgent.length ? 'callout-need' : 'callout-low'}`}>
            Tu grupo está {urgent.length ? 'en nivel crítico' : 'bajo'} en {needs.map((n) => n.bank.name).join(', ')}.
          </p>
        )}
        {canDonate && !appointment && (
          <Link className="btn" href="/">
            Ver dónde donar
          </Link>
        )}
        <p className="source">
          Criterio orientativo del Ministerio de Salud: 2 meses entre donaciones y un máximo por año. En el banco te
          evalúan y deciden si podés donar ese día.
        </p>
      </section>

      <Booking banks={banks} appointment={appointment} earliest={next.next_possible_on} onChange={onChange} />

      <Donations userId={userId} donations={donations} onChange={onChange} />

      <section className="card" aria-labelledby="data-title">
        <div className="card-head">
          <h2 id="data-title">Tus datos</h2>
          {!editing && (
            <button className="btn-link" onClick={() => setEditing(true)}>
              Editar
            </button>
          )}
        </div>
        {editing ? (
          <ProfileForm
            initial={donor}
            withConsent={false}
            submitLabel="Guardar cambios"
            onCancel={() => setEditing(false)}
            onSubmit={async (p: ProfileInput) => {
              const { error } = await backend().from('donors').update(p).eq('user_id', userId)
              if (error) return SAVE_ERROR
              setEditing(false)
              await onChange()
              return null
            }}
          />
        ) : (
          <dl className="facts">
            <div>
              <dt>Grupo</dt>
              <dd>{donor.blood_group ? showGroup(donor.blood_group) : 'Sin cargar'}</dd>
            </div>
            <div>
              <dt>Zona</dt>
              <dd>
                {donor.city}, {donor.province}
              </dd>
            </div>
            <div>
              <dt>Avisos por mail</dt>
              <dd>{donor.notify_by_email ? 'Sí' : 'No'}</dd>
            </div>
            <div>
              <dt>Consentimiento</dt>
              <dd>{formatDate(donor.consent_at.slice(0, 10))}</dd>
            </div>
          </dl>
        )}
        <DeleteData userId={userId} onDone={onChange} />
      </section>

      {isStaff && (
        <section className="card staff-link">
          <p>
            <strong>Trabajás en un banco de sangre.</strong> Desde el panel actualizás el stock y registrás donaciones.
          </p>
          <Link className="btn" href="/banco">
            Ir al panel del banco
          </Link>
        </section>
      )}

      <p>
        <button className="btn-link" onClick={onSignOut}>
          Cerrar sesión
        </button>
      </p>
    </div>
  )
}

function Donations({ userId, donations, onChange }: { userId: string; donations: Donation[]; onChange: () => Promise<void> }) {
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState('')
  const today = todayInCordoba()

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const day = String(new FormData(e.currentTarget).get('day') ?? '')
    if (!day || day > today) return setError('Elegí una fecha de hoy o anterior.')
    const { error } = await backend()
      .from('donations')
      .insert({ donor_id: userId, donated_on: day, self_reported: true })
    if (error) return setError(SAVE_ERROR)
    setError('')
    setAdding(false)
    await onChange()
  }

  async function remove(id: number) {
    const { error } = await backend().from('donations').delete().eq('id', id)
    if (error) return setError('No pudimos borrarla.')
    await onChange()
  }

  return (
    <section className="card" aria-labelledby="donations-title">
      <div className="card-head">
        <h2 id="donations-title">Tus donaciones</h2>
        {!adding && (
          <button className="btn-link" onClick={() => setAdding(true)}>
            Cargar una anterior
          </button>
        )}
      </div>

      {adding && (
        <form className="form inline" onSubmit={add}>
          <label className="field">
            <span>¿Cuándo donaste?</span>
            <input type="date" name="day" required max={today} />
          </label>
          <div className="actions">
            <button className="btn">Guardar</button>
            <button type="button" className="btn-ghost" onClick={() => setAdding(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {donations.length === 0 ? (
        <p className="muted">
          Cuando dones en un banco que use DonAR, aparece acá. Si donaste antes, cargala para calcular bien cuándo
          podés volver.
        </p>
      ) : (
        <ul className="donations">
          {donations.map((d) => (
            <li key={d.id}>
              <div>
                <p className="d-date">{formatDate(d.donated_on)}</p>
                <p className="muted small-inline">{d.self_reported ? 'Cargada por vos' : d.bank?.name}</p>
                {d.used_at && <p className="helped">Tu sangre ya ayudó a alguien</p>}
              </div>
              {d.self_reported && (
                <button className="btn-link danger" onClick={() => remove(d.id)} aria-label={`Borrar la donación del ${formatDate(d.donated_on)}`}>
                  Borrar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

// Borra el perfil de donante y las donaciones cargadas a mano. Las que registró un banco quedan
// en el banco (son su registro). Confirmación en la página: el visor no muestra confirm().
function DeleteData({ userId, onDone }: { userId: string; onDone: () => Promise<void> }) {
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState('')

  async function confirm() {
    const db = backend()
    const a = await db.from('donations').delete().eq('donor_id', userId).eq('self_reported', true)
    const b = await db.from('donors').delete().eq('user_id', userId)
    if (a.error || b.error) return setError('No pudimos borrar tus datos. Probá de nuevo.')
    await onDone()
  }

  if (!asking) {
    return (
      <p className="delete-row">
        <button className="btn-link danger" onClick={() => setAsking(true)}>
          Borrar mis datos de donante
        </button>
      </p>
    )
  }
  return (
    <div className="confirm" role="alertdialog" aria-labelledby="del-title">
      <p id="del-title">
        <strong>¿Borrar tu perfil?</strong> Se borran tu grupo, tu zona, tus preferencias y las donaciones que cargaste
        vos. No se puede deshacer. Tu cuenta sigue existiendo para que puedas volver.
      </p>
      {error && <p className="form-error">{error}</p>}
      <div className="actions">
        <button className="btn danger-bg" onClick={confirm}>
          Sí, borrar
        </button>
        <button className="btn-ghost" onClick={() => setAsking(false)}>
          Cancelar
        </button>
      </div>
    </div>
  )
}
