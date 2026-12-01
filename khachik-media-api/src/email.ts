import { Resend } from 'resend'
import { config } from './config.js'

let client: Resend | null = null

function getResend(): Resend | null {
  if (!config.resendApiKey) return null
  if (!client) client = new Resend(config.resendApiKey)
  return client
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

export type ContactInquiry = {
  name: string
  phone: string
  message: string
  source?: string
}

async function sendViaResend(inquiry: ContactInquiry): Promise<{ id: string }> {
  const resend = getResend()
  if (!resend) throw new Error('Resend is not configured')

  const name = escapeHtml(inquiry.name)
  const phone = escapeHtml(inquiry.phone)
  const message = escapeHtml(inquiry.message || '(no message)')
  const source = escapeHtml(inquiry.source || 'website')

  const { data, error } = await resend.emails.send({
    from: config.contactFromEmail,
    to: [config.contactToEmail],
    subject: `New inquiry from ${inquiry.name}`,
    text: [
      'New Khachik Media contact inquiry',
      '',
      `Name: ${inquiry.name}`,
      `Phone: ${inquiry.phone}`,
      `Source: ${inquiry.source || 'website'}`,
      '',
      'Message:',
      inquiry.message || '(no message)',
    ].join('\n'),
    html: `
      <h2>New Khachik Media contact inquiry</h2>
      <p><strong>Name:</strong> ${name}</p>
      <p><strong>Phone:</strong> ${phone}</p>
      <p><strong>Source:</strong> ${source}</p>
      <p><strong>Message:</strong></p>
      <p>${message.replaceAll('\n', '<br />')}</p>
    `,
  })

  if (error) throw new Error(error.message)
  if (!data?.id) throw new Error('Resend did not return an email id')
  return { id: data.id }
}

async function sendViaWeb3Forms(inquiry: ContactInquiry): Promise<{ id: string }> {
  const accessKey = config.web3formsAccessKey
  if (!accessKey) throw new Error('WEB3FORMS_ACCESS_KEY is not configured')

  const res = await fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      access_key: accessKey,
      subject: `New inquiry from ${inquiry.name}`,
      from_name: 'Khachik Media website',
      name: inquiry.name,
      phone: inquiry.phone,
      message: inquiry.message || '(no message)',
      source: inquiry.source || 'website',
      to: config.contactToEmail,
    }),
    signal: AbortSignal.timeout(10_000),
  })

  const body = (await res.json().catch(() => ({}))) as {
    success?: boolean
    message?: string
  }
  if (!res.ok || body.success === false) {
    throw new Error(body.message || `Web3Forms failed (${res.status})`)
  }
  return { id: `web3forms:${Date.now()}` }
}

/**
 * FormSubmit — no API key. First POST emails an activation link to CONTACT_TO_EMAIL;
 * after that inbox confirms once, every inquiry lands there.
 * Uses the classic form endpoint (more reliable than /ajax from some networks).
 */
async function sendViaFormSubmit(inquiry: ContactInquiry): Promise<{ id: string }> {
  const body = new URLSearchParams({
    name: inquiry.name,
    phone: inquiry.phone,
    message: inquiry.message || '(no message)',
    source: inquiry.source || 'website',
    _subject: `New inquiry from ${inquiry.name}`,
    _template: 'table',
    _captcha: 'false',
  })

  const res = await fetch(`https://formsubmit.co/${config.contactToEmail}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'text/html,application/json',
      Origin: 'https://www.khachikmedia.com',
      Referer: 'https://www.khachikmedia.com/',
    },
    body,
    redirect: 'follow',
    signal: AbortSignal.timeout(20_000),
  })

  if (!res.ok) {
    throw new Error(`FormSubmit failed (${res.status})`)
  }
  return { id: `formsubmit:${Date.now()}` }
}

/**
 * Prefer Resend → Web3Forms (if keyed) → FormSubmit (zero-key activation flow).
 */
export async function sendContactInquiry(inquiry: ContactInquiry): Promise<{ id: string }> {
  if (config.resendApiKey) {
    try {
      return await sendViaResend(inquiry)
    } catch (err) {
      console.error('Resend failed, trying next mail path:', err)
    }
  }

  if (config.web3formsAccessKey) {
    try {
      return await sendViaWeb3Forms(inquiry)
    } catch (err) {
      console.error('Web3Forms failed, trying FormSubmit:', err)
    }
  }

  return sendViaFormSubmit(inquiry)
}
