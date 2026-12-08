// Lambda que dispara EventBridge Scheduler una vez por día.
// Lee la base como service_role (firma IAM con amplifygen3:Connect) y manda los mails por SES.
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2'
import { fromNodeProviderChain } from '@aws-sdk/credential-providers'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { runAvisos, todayInCordoba } from './core.ts'

const ses = new SESv2Client({})

function env(name: string) {
  const v = process.env[name]
  if (!v) throw new Error(`Falta la variable de entorno ${name}`)
  return v
}

export async function handler(event: { dryRun?: boolean; today?: string } = {}) {
  const db = createClient(env('AMPLIFY_BACKEND_URL'), { awsCredentialsProvider: fromNodeProviderChain() })
  const from = env('FROM_EMAIL')
  const result = await runAvisos({
    db: db as never,
    appUrl: env('APP_URL').replace(/\/$/, ''),
    today: event.today ?? todayInCordoba(),
    dryRun: event.dryRun ?? process.env.DRY_RUN === 'true',
    log: (msg, extra) => console.log(JSON.stringify({ msg, ...extra })),
    send: async (m) => {
      await ses.send(
        new SendEmailCommand({
          FromEmailAddress: from,
          Destination: { ToAddresses: [m.to] },
          Content: {
            Simple: {
              Subject: { Data: m.subject, Charset: 'UTF-8' },
              Body: { Text: { Data: m.text, Charset: 'UTF-8' }, Html: { Data: m.html, Charset: 'UTF-8' } },
            },
          },
        }),
      )
    },
  })
  console.log(JSON.stringify({ msg: 'resumen', ...result }))
  return result
}
