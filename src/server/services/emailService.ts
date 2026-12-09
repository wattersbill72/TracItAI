import { Resend } from 'resend'
import { env } from '../../lib/env'

const resend = new Resend(env.RESEND_API_KEY)

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

interface Message {
  to: string
  subject: string
  /** Plain-text paragraphs; escaped and wrapped for the HTML part. */
  paragraphs: string[]
  button?: { label: string; url: string }
}

function render({ paragraphs, button }: Pick<Message, 'paragraphs' | 'button'>): { html: string; text: string } {
  const body = paragraphs.map((p) => `<p style="margin:0 0 16px">${escapeHtml(p)}</p>`).join('')
  const btn = button
    ? `<p style="margin:24px 0"><a href="${escapeHtml(button.url)}" style="background:#1D9E75;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${escapeHtml(button.label)}</a></p>`
    : ''
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5;color:#1A2432;max-width:520px"><p style="font-size:20px;font-weight:700;color:#178A63;margin:0 0 20px">TracItAI</p>${body}${btn}</div>`
  const text = [...paragraphs, ...(button ? [`${button.label}: ${button.url}`] : [])].join('\n\n')
  return { html, text }
}

export async function sendEmail(msg: Message): Promise<void> {
  const { html, text } = render(msg)
  const { error } = await resend.emails.send({
    from: env.RESEND_FROM_EMAIL,
    to: msg.to,
    subject: msg.subject,
    html,
    text,
  })
  if (error) throw new Error(`Email send failed: ${error.name}`)
}

export function sendWaitlistConfirmation(to: string, name: string) {
  return sendEmail({
    to,
    subject: "You're on the TracItAI waitlist 🏌️",
    paragraphs: [
      `Hi ${name},`,
      "You're on the list. We'll be in touch when your spot opens up.",
      'TracItAI helps golfers combine GoPro footage with shot data to build a real coaching dataset: every round, every swing, every pattern.',
      `We'll send your invite to this address: ${to}`,
      '— The TracItAI team',
    ],
  })
}

export function sendInviteEmail(to: string, name: string | null, url: string) {
  return sendEmail({
    to,
    subject: 'Your TracItAI invite is here 🏌️',
    paragraphs: [
      name ? `Hi ${name},` : 'Hi there,',
      "You've been invited to TracItAI, your personal golf analytics platform.",
      'Click below to create your account. This link expires in 48 hours.',
    ],
    button: { label: 'Create my account →', url },
  })
}

export function sendPasswordResetEmail(to: string, name: string, url: string) {
  return sendEmail({
    to,
    subject: 'Reset your TracItAI password',
    paragraphs: [
      `Hi ${name},`,
      'Click below to reset your password. This link expires in 1 hour.',
      "If you didn't request this, you can ignore this email.",
    ],
    button: { label: 'Reset my password →', url },
  })
}

export function sendDeletionRequestEmail(to: string, user: { name: string; email: string; id: string }) {
  return sendEmail({
    to,
    subject: 'TracItAI account deletion request',
    paragraphs: [
      'A user has requested account deletion.',
      `Name: ${user.name}`,
      `Email: ${user.email}`,
      `User ID: ${user.id}`,
      'No data has been deleted. Review the request and contact the user.',
    ],
  })
}
