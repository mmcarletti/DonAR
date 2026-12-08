import type { Database } from './db.types'

export type BloodGroup = Database['public']['Enums']['blood_group']
export type StockLevel = Database['public']['Enums']['stock_level']

export const BLOOD_GROUPS: BloodGroup[] = ['0-', '0+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+']

// "0−" con signo menos tipográfico; el dato sigue siendo "0-".
export const showGroup = (g: string) => g.replace('-', '−')

export const PROVINCES = [
  'Buenos Aires', 'Ciudad Autónoma de Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba',
  'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones',
  'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe',
  'Santiago del Estero', 'Tierra del Fuego', 'Tucumán',
]
