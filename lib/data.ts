import 'server-only'
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'
import type { Database, Tables } from './db.types'

export type BloodGroup = Database['public']['Enums']['blood_group']
export type StockLevel = Database['public']['Enums']['stock_level']

export type BankWithStock = Pick<
  Tables<'blood_banks'>,
  'id' | 'name' | 'city' | 'address' | 'lat' | 'lng' | 'hours' | 'appointment_channel' | 'is_demo' | 'source_url'
> & { stock: { blood_group: BloodGroup; level: StockLevel; updated_at: string }[] }

export type Drive = Pick<
  Tables<'blood_drives'>,
  'id' | 'place_name' | 'address' | 'city' | 'lat' | 'lng' | 'starts_at' | 'ends_at' | 'source_url'
>

export const BLOOD_GROUPS: BloodGroup[] = ['0-', '0+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']

// Cliente anónimo (clave publicable): solo ve lo que RLS deja ver a cualquiera.
function backend() {
  return createClientFromEnv()
}

export async function getProvinceData(province: string, now: Date) {
  const db = backend()
  const [banks, drives] = await Promise.all([
    db
      .from('blood_banks')
      .select(
        'id, name, city, address, lat, lng, hours, appointment_channel, is_demo, source_url, stock:blood_stock(blood_group, level, updated_at)',
      )
      .eq('province', province)
      .order('name'),
    db
      .from('blood_drives')
      .select('id, place_name, address, city, lat, lng, starts_at, ends_at, source_url')
      .eq('province', province)
      // una colecta sin hora de cierre sigue "vigente" hasta 6 h después de empezar
      .gte('starts_at', new Date(now.getTime() - 6 * 3600_000).toISOString())
      .order('starts_at'),
  ])
  if (banks.error) throw new Error(`blood_banks: ${banks.error.message}`)
  if (drives.error) throw new Error(`blood_drives: ${drives.error.message}`)

  const order = (g: BloodGroup) => BLOOD_GROUPS.indexOf(g)
  const bankRows = (banks.data as unknown as BankWithStock[]).map((b) => ({
    ...b,
    stock: [...b.stock].sort((x, y) => order(x.blood_group) - order(y.blood_group)),
  }))
  const driveRows = (drives.data as Drive[]).filter((d) => {
    const end = d.ends_at ? new Date(d.ends_at) : new Date(new Date(d.starts_at).getTime() + 6 * 3600_000)
    return end > now
  })
  return { banks: bankRows, drives: driveRows }
}
