const TZ = 'America/Argentina/Cordoba'

// "Jueves 10 dic"
export function formatDay(iso: string) {
  const parts = new Intl.DateTimeFormat('es-AR', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'short' })
    .formatToParts(new Date(iso))
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  const day = `${get('weekday')} ${get('day')} ${get('month').replace('.', '')}`
  return day.charAt(0).toUpperCase() + day.slice(1)
}

export function formatTime(iso: string) {
  return new Intl.DateTimeFormat('es-AR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(
    new Date(iso),
  )
}

export function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat('es-AR', { timeZone: TZ, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(
    new Date(iso),
  )
}

// "hoy", "mañana" o nada, según el día calendario en Córdoba.
export function relativeDay(iso: string, now: Date) {
  const key = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d)
  const day = key(new Date(iso))
  if (day === key(now)) return 'Hoy'
  if (day === key(new Date(now.getTime() + 86_400_000))) return 'Mañana'
  return null
}

export function directionsUrl(lat: number, lng: number) {
  return `https://www.openstreetmap.org/directions?to=${lat}%2C${lng}`
}
