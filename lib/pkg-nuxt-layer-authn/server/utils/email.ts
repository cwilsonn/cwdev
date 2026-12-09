import { consoleStubAllowed, selectEmailProvider } from '../../src/email'

export interface SendEmailInput {
  to: string
  subject: string
  text: string
  html?: string
}

const EMAIL_FROM = process.env.EMAIL_FROM || 'no-reply@example.com'

// Built once per server lifetime. Each provider is imported on first use, so a project that never sends
// through SMTP never loads nodemailer (both are optional peers of this layer).
let resendClient: unknown
let smtpTransport: unknown

async function sendViaResend(input: SendEmailInput) {
  const { Resend } = await import('resend')
  const client = (resendClient ??= new Resend(process.env.RESEND_API_KEY)) as InstanceType<typeof Resend>
  const { error } = await client.emails.send({
    from: EMAIL_FROM,
    to: input.to,
    subject: input.subject,
    text: input.text,
    ...(input.html ? { html: input.html } : {}),
  })
  if (error) throw new Error(`Resend: ${error.message}`)
}

async function sendViaSmtp(input: SendEmailInput) {
  const nodemailer = await import('nodemailer')
  const transport = (smtpTransport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  })) as import('nodemailer').Transporter
  await transport.sendMail({ from: EMAIL_FROM, to: input.to, subject: input.subject, text: input.text, html: input.html })
}

/**
 * Send one email through the first configured provider: Resend (`RESEND_API_KEY`), then SMTP (`SMTP_HOST`),
 * then a console stub. The stub prints the message, reset link and token included, so it is development
 * only: in production with no provider this throws instead of writing links into the logs.
 */
export async function sendEmail(input: SendEmailInput): Promise<void> {
  const provider = selectEmailProvider(process.env)
  if (provider === 'resend') return sendViaResend(input)
  if (provider === 'smtp') return sendViaSmtp(input)
  if (!consoleStubAllowed(process.env)) {
    throw new Error('No email provider configured: set RESEND_API_KEY or SMTP_HOST (the console stub is development only)')
  }
  console.info(`[email:stub] to=${input.to} subject="${input.subject}"\n${input.text}\n`)
}
