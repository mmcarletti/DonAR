// Corre los avisos contra el stack LOCAL y manda los mails a Mailpit (http://localhost:8025).
// Uso: node functions/avisos/local.ts [--dry-run] [--today AAAA-MM-DD]
import nodemailer from 'nodemailer'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { runAvisos, todayInCordoba } from './core.ts'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const today = args.includes('--today') ? args[args.indexOf('--today') + 1] : todayInCordoba()

// En local el SDK firma con credenciales de prueba: no hace falta AWS.
const db = createClient('http://localhost:3001', { awsCredentialsProvider: async () => ({ accessKeyId: 'local', secretAccessKey: 'local' }) })
const smtp = nodemailer.createTransport({ host: 'localhost', port: 1025, secure: false })

const result = await runAvisos({
  db: db as never,
  appUrl: 'http://localhost:3000',
  today,
  dryRun,
  log: (msg, extra) => console.log(msg, extra ?? ''),
  send: async (m) => {
    await smtp.sendMail({ from: 'DonAR <avisos@donar.local>', to: m.to, subject: m.subject, text: m.text, html: m.html })
  },
})
console.log('resumen:', result)
