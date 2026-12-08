'use client'

import { useSyncExternalStore } from 'react'
import type { BankWithStock, BloodGroup, StockLevel } from '@/lib/data'

const GROUPS: BloodGroup[] = ['0-', '0+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']
const STORAGE_KEY = 'donar.grupo'
const CHANGED = 'donar:grupo'

// El grupo elegido vive en localStorage (solo en este navegador; nunca se manda al servidor).
function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(CHANGED, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(CHANGED, onChange)
  }
}
function readGroup(): BloodGroup | '' {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as BloodGroup | null
    return saved && GROUPS.includes(saved) ? saved : ''
  } catch {
    return ''
  }
}

const LEVEL: Record<StockLevel, { label: string; icon: string; cls: string }> = {
  critico: { label: 'Crítico', icon: '!', cls: 'lvl-critico' },
  bajo: { label: 'Bajo', icon: '↓', cls: 'lvl-bajo' },
  normal: { label: 'Normal', icon: '✓', cls: 'lvl-normal' },
}

// Se muestra "0−" con signo menos tipográfico; el dato sigue siendo "0-".
const show = (g: string) => g.replace('-', '−')

export default function NeedsPanel({ bank }: { bank: BankWithStock }) {
  const mine = useSyncExternalStore(subscribe, readGroup, () => '' as const)

  function pick(g: BloodGroup | '') {
    try {
      if (g) localStorage.setItem(STORAGE_KEY, g)
      else localStorage.removeItem(STORAGE_KEY)
    } catch {}
    window.dispatchEvent(new Event(CHANGED))
  }

  const mineLevel = mine ? bank.stock.find((s) => s.blood_group === mine)?.level : undefined

  return (
    <section className="card needs" aria-labelledby={`needs-${bank.id}`}>
      <div className="needs-head">
        <div>
          <h2 id={`needs-${bank.id}`}>Qué falta hoy</h2>
          <p className="muted">{bank.name}</p>
        </div>
        <label className="picker">
          <span>Tu grupo</span>
          <select value={mine} onChange={(e) => pick(e.target.value as BloodGroup | '')}>
            <option value="">No sé / elegir</option>
            {GROUPS.map((g) => (
              <option key={g} value={g}>
                {show(g)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {mine && mineLevel && (
        <p className={`callout ${mineLevel === 'normal' ? 'callout-ok' : 'callout-need'}`} role="status">
          {mineLevel === 'normal'
            ? `Hoy hay ${show(mine)} suficiente. Igual podés donar: el stock se renueva todos los días.`
            : `Tu grupo ${show(mine)} está ${mineLevel === 'critico' ? 'en nivel crítico' : 'bajo'}. Tu donación hace falta ahora.`}
        </p>
      )}

      <ul className="stock-grid" aria-label="Stock por grupo sanguíneo">
        {bank.stock.map((s) => {
          const l = LEVEL[s.level]
          return (
            <li key={s.blood_group} className={`stock ${l.cls} ${mine === s.blood_group ? 'is-mine' : ''}`}>
              <span className="stock-group">{show(s.blood_group)}</span>
              <span className="stock-level">
                <span aria-hidden="true" className="stock-icon">
                  {l.icon}
                </span>
                {l.label}
              </span>
            </li>
          )
        })}
      </ul>

      {bank.is_demo && (
        <p className="demo-note">
          <strong>Datos de demostración.</strong> Este banco todavía no carga su stock en DonAR; los niveles son
          ilustrativos.
        </p>
      )}

      <div className="how">
        <div>
          <p className="how-title">Cómo donar acá</p>
          <p>
            {bank.address}, {bank.city}
            {bank.hours ? ` · ${bank.hours}` : ''}
          </p>
          {bank.appointment_channel && <p>Turnos: {bank.appointment_channel}</p>}
        </div>
      </div>
    </section>
  )
}
