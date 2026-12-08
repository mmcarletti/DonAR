'use client'

import { createClient } from '@aws-amplifygen3/backend-client-js'
import type { Database } from './db.types'

// Un solo cliente por pestaña. Solo se usa desde código del navegador (efectos y handlers):
// en el servidor no hay sesión. Crearlo en cualquier página también canjea el código de un
// solo uso con el que vuelven los links de verificación y de reseteo.
let client: ReturnType<typeof createClient<Database>> | undefined

export function backend() {
  client ??= createClient<Database>(
    process.env.AMPLIFY_BACKEND_URL!,
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
    { auth: { locale: 'es' } },
  )
  return client
}

// Mensajes en castellano para los códigos de error del login (el SDK los da en error.code).
const AUTH_ERRORS: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'El mail o la contraseña no coinciden.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Ya hay una cuenta con ese mail. Probá ingresar.',
  PASSWORD_TOO_SHORT: 'La contraseña tiene que tener al menos 10 caracteres.',
  PASSWORD_TOO_LONG: 'La contraseña es demasiado larga.',
  EMAIL_NOT_VERIFIED: 'Todavía no confirmaste tu mail. Te reenviamos el link: revisá tu casilla.',
  INVALID_EMAIL: 'Ese mail no parece válido.',
  over_request_rate_limit: 'Demasiados intentos seguidos. Esperá un minuto y probá de nuevo.',
}

export function authMessage(error: { code?: string; status?: number; message?: string } | null | undefined) {
  if (!error) return ''
  if (error.status === 0) return 'No pudimos conectarnos. Revisá tu conexión y probá de nuevo.'
  return (error.code && AUTH_ERRORS[error.code]) || 'Algo salió mal. Probá de nuevo en un rato.'
}
