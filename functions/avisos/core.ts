// Lógica de los avisos, independiente de dónde corre (Lambda o local) y de cómo se manda el mail.
import { render, type Email, type Pending } from './emails.ts'

type Db = {
  rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }>
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => PromiseLike<{ error: { message: string; code?: string } | null }>
  }
}

export type RunOptions = {
  db: Db
  send: (email: Email) => Promise<void>
  appUrl: string
  today: string // AAAA-MM-DD en Córdoba
  dryRun?: boolean
  log?: (msg: string, extra?: Record<string, unknown>) => void
}

export type RunResult = { pending: number; sent: number; failed: number; dryRun: boolean }

export function todayInCordoba(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Cordoba' }).format(now)
}

export async function runAvisos({ db, send, appUrl, today, dryRun = false, log = () => {} }: RunOptions): Promise<RunResult> {
  const { data, error } = await db.rpc('pending_notifications', { p_today: today })
  if (error) throw new Error(`pending_notifications: ${error.message}`)
  const pending = (data ?? []) as Pending[]
  const result: RunResult = { pending: pending.length, sent: 0, failed: 0, dryRun }

  for (const p of pending) {
    // Nunca se loguea el mail ni el nombre: solo el id del donante y el tipo de aviso.
    const meta = { donor: p.donor_id, kind: p.kind, ref: p.ref }
    if (dryRun) {
      log('aviso (dry run, no se envía)', meta)
      continue
    }
    try {
      // Primero se registra: si el envío falla, no se reintenta en loop ese mismo aviso.
      const ins = await db.from('notifications').insert({ donor_id: p.donor_id, kind: p.kind, ref: p.ref })
      if (ins.error) {
        if (ins.error.code === '23505') continue // ya se avisó (otra corrida en paralelo)
        throw new Error(ins.error.message)
      }
      await send(render(p, appUrl))
      result.sent++
      log('aviso enviado', meta)
    } catch (e) {
      result.failed++
      log('aviso fallido', { ...meta, error: e instanceof Error ? e.message : String(e) })
    }
  }
  return result
}
