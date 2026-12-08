// Textos de los avisos. Cada mail dice por qué le llega a la persona y cómo dejar de recibirlos.

export type Pending = {
  donor_id: string
  email: string
  display_name: string
  kind: 'falta_grupo' | 'podes_volver'
  ref: string
  blood_group: string | null
  level: 'bajo' | 'critico' | null
  bank_name: string | null
  bank_address: string | null
  bank_city: string | null
  appointment_channel: string | null
  next_possible_on: string
}

export type Email = { to: string; subject: string; text: string; html: string }

const show = (g: string | null) => (g ?? '').replace('-', '−')

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function layout(appUrl: string, title: string, paragraphs: string[], cta: { label: string; href: string }) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;line-height:1.5">${p}</p>`).join('')
  return `<!doctype html><html lang="es-AR"><body style="margin:0;background:#f3f7fa;font-family:Arial,Helvetica,sans-serif;color:#12293a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e0e8ef;border-radius:14px">
<tr><td style="padding:22px 24px 6px;font-weight:bold;font-size:18px;color:#c8283a">DonAR</td></tr>
<tr><td style="padding:6px 24px 4px"><h1 style="font-size:22px;margin:0 0 14px">${esc(title)}</h1>${body}
<p style="margin:20px 0 22px"><a href="${cta.href}" style="background:#c8283a;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 18px;border-radius:10px;display:inline-block">${esc(cta.label)}</a></p></td></tr>
<tr><td style="padding:14px 24px 22px;border-top:1px solid #e0e8ef;font-size:12px;color:#5a6e7d;line-height:1.5">
Te llega este mail porque activaste los avisos en DonAR. Para dejar de recibirlos, entrá a
<a href="${appUrl}/mi-cuenta" style="color:#0b6e86">Mi cuenta</a> → Tus datos → Editar y desmarcá los avisos.<br>
DonAR no reemplaza la evaluación médica: si podés donar lo decide el banco de sangre.
</td></tr></table></td></tr></table></body></html>`
}

export function render(p: Pending, appUrl: string): Email {
  const name = p.display_name.split(' ')[0]
  const footerText =
    `\n\n--\nTe llega este mail porque activaste los avisos en DonAR. Para dejar de recibirlos: ${appUrl}/mi-cuenta → Tus datos → Editar.\n` +
    'DonAR no reemplaza la evaluación médica: si podés donar lo decide el banco de sangre.'

  if (p.kind === 'falta_grupo') {
    const nivel = p.level === 'critico' ? 'en nivel crítico' : 'bajo'
    const subject = `Falta sangre ${show(p.blood_group)}: tu donación hace falta esta semana`
    const lines = [
      `Hola ${name}:`,
      `El ${p.bank_name} tiene el grupo ${show(p.blood_group)} ${nivel}, y vos ya podés donar.`,
      `Dónde: ${p.bank_address}, ${p.bank_city}.` + (p.appointment_channel ? ` Turnos: ${p.appointment_channel}.` : ''),
      'Llevá tu DNI y desayuná normalmente: no hace falta ir en ayunas.',
    ]
    return {
      to: p.email,
      subject,
      text: lines.join('\n\n') + `\n\nReservá tu turno: ${appUrl}/mi-cuenta` + footerText,
      html: layout(appUrl, `Falta sangre ${show(p.blood_group)}`, lines.map(esc), {
        label: 'Reservar turno',
        href: `${appUrl}/mi-cuenta`,
      }),
    }
  }

  const subject = 'Ya podés volver a donar sangre'
  const lines = [
    `Hola ${name}:`,
    'Ya pasaron los 2 meses desde tu última donación, así que podés volver a donar.',
    'Con que el 5 % de la población done dos veces por año alcanza para todo el país. Gracias por ser parte.',
  ]
  return {
    to: p.email,
    subject,
    text: lines.join('\n\n') + `\n\nMirá qué falta y reservá: ${appUrl}` + footerText,
    html: layout(appUrl, subject, lines.map(esc), { label: 'Ver qué falta hoy', href: appUrl }),
  }
}
