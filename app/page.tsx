import { Suspense } from 'react'
import { connection } from 'next/server'
import { getProvinceData, type BloodGroup } from '@/lib/data'
import { directionsUrl, formatDay, formatTime, relativeDay } from '@/lib/format'
import MapLoader from './components/MapLoader'
import NeedsPanel from './components/NeedsPanel'

const PROVINCE = 'Córdoba'
const show = (g: string) => g.replace('-', '−')

export default function Home() {
  return (
    <main className="wrap">
      <header className="top">
        <p className="brand">
          <span className="drop" aria-hidden="true" />
          DonAR
        </p>
        <p className="muted">Córdoba</p>
      </header>

      <Suspense fallback={<Skeleton />}>
        <ProvinceView />
      </Suspense>

      <footer className="foot">
        <p>
          DonAR no reemplaza la evaluación médica: la aptitud para donar la decide siempre el banco de sangre.
        </p>
        <p>
          Bancos y colectas: Ministerio de Salud de la Provincia de Córdoba. Mapa: © colaboradores de OpenStreetMap.
        </p>
      </footer>
    </main>
  )
}

async function ProvinceView() {
  await connection() // datos frescos en cada visita: el stock cambia durante el día
  const now = new Date()
  const { banks, drives } = await getProvinceData(PROVINCE, now)

  const needed = banks
    .flatMap((b) => b.stock.filter((s) => s.level !== 'normal'))
    .sort((a, b) => (a.level === b.level ? 0 : a.level === 'critico' ? -1 : 1))
  const groups = [...new Set(needed.map((s) => s.blood_group))] as BloodGroup[]
  const critical = needed.filter((s) => s.level === 'critico').map((s) => s.blood_group)
  const upcoming = drives.slice(0, 8)

  return (
    <>
      <section className="hero">
        <h1>
          {groups.length ? (
            <>
              Hoy en Córdoba falta sangre <span className="hero-groups">{groups.map(show).join(', ')}</span>
            </>
          ) : (
            'Hoy en Córdoba el stock está cubierto'
          )}
        </h1>
        <p className="lead">
          Desde 2026 ninguna familia tiene que salir a buscar donantes para una cirugía. Ahora la sangre depende de
          quienes donamos por voluntad propia{critical.length ? `, y el ${critical.map(show).join(' y ')} está en nivel crítico` : ''}.
        </p>
        {banks.some((b) => b.is_demo) && <p className="demo-pill">Stock de demostración</p>}
      </section>

      <div className="grid">
        <div className="col">
          {banks.map((b) => (
            <NeedsPanel key={b.id} bank={b} />
          ))}
          <BeforeYouGo />
        </div>

        <div className="col">
          <section className="card map-card" aria-labelledby="map-title">
            <div className="map-head">
              <h2 id="map-title">Dónde donar</h2>
              <ul className="legend" aria-label="Referencias del mapa">
                <li>
                  <span className="key key-bank" aria-hidden="true" /> Banco de sangre
                </li>
                <li>
                  <span className="key key-drive" aria-hidden="true" /> Colecta
                </li>
              </ul>
            </div>
            <MapLoader banks={banks} drives={drives} />
          </section>

          <section className="card" aria-labelledby="drives-title">
            <h2 id="drives-title">Próximas colectas</h2>
            {upcoming.length === 0 ? (
              <p className="muted">No hay colectas cargadas para los próximos días.</p>
            ) : (
              <ol className="drives">
                {upcoming.map((d) => {
                  const rel = relativeDay(d.starts_at, now)
                  return (
                    <li key={d.id}>
                      <div className="drive-when">
                        <span className="drive-day">{rel ?? formatDay(d.starts_at)}</span>
                        <span className="muted">
                          {d.ends_at
                            ? `${formatTime(d.starts_at)} a ${formatTime(d.ends_at)}`
                            : `desde las ${formatTime(d.starts_at)}`}
                        </span>
                      </div>
                      <div className="drive-where">
                        <span className="drive-place">{d.place_name}</span>
                        <span className="muted">
                          {d.address}, {d.city}
                        </span>
                      </div>
                      <a className="drive-go" href={directionsUrl(d.lat, d.lng)} target="_blank" rel="noreferrer">
                        Cómo llegar
                      </a>
                    </li>
                  )
                })}
              </ol>
            )}
            {drives.length > upcoming.length && (
              <p className="muted small">Y {drives.length - upcoming.length} más este mes.</p>
            )}
          </section>
        </div>
      </div>
    </>
  )
}

// Requisitos tal como los publica el Ministerio de Salud de Córdoba (cronograma de diciembre de 2026)
// y la guía nacional (argentina.gob.ar/salud/donarsangre). La aptitud la decide el banco.
function BeforeYouGo() {
  return (
    <section className="card" aria-labelledby="before-title">
      <h2 id="before-title">Antes de ir</h2>
      <ul className="checklist">
        <li>Tener entre 18 y 65 años y pesar más de 50 kg.</li>
        <li>Sentirte bien de salud y haber dormido al menos 6 horas.</li>
        <li>Desayunar normalmente: no hace falta ir en ayunas.</li>
        <li>Llevar DNI, cédula o pasaporte.</li>
        <li>Si ya donaste, esperar al menos 2 meses desde la última vez.</li>
      </ul>
      <p className="source">
        Fuentes:{' '}
        <a href="https://prensa.cba.gov.ar/donacion-de-sangre-en-cordoba-cronograma-de-colectas-para-diciembre-en-capital-e-interior/" target="_blank" rel="noreferrer">
          Ministerio de Salud de Córdoba
        </a>{' '}
        y{' '}
        <a href="https://www.argentina.gob.ar/salud/donarsangre/preguntas" target="_blank" rel="noreferrer">
          argentina.gob.ar
        </a>
        . En el banco te hacen una entrevista y deciden si podés donar ese día.
      </p>
    </section>
  )
}

function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Cargando">
      <div className="hero">
        <div className="sk sk-title" />
        <div className="sk sk-line" />
      </div>
      <div className="grid">
        <div className="card sk-card" />
        <div className="card sk-card" />
      </div>
    </div>
  )
}
