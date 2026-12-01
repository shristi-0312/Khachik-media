import { Router } from 'express'
import { sendContactInquiry } from '../email.js'
import { config } from '../config.js'
import { prisma } from '../db.js'
import { contactSchema } from '../validation.js'

export const contactRouter = Router()

contactRouter.post('/', async (req, res) => {
  const parsed = contactSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid contact details', details: parsed.error.flatten() })
    return
  }

  const payload = parsed.data
  let inquiry
  try {
    inquiry = await prisma.contactInquiry.create({
      data: {
        name: payload.name,
        phone: payload.phone,
        message: payload.message || '',
        source: payload.source || 'website',
      },
    })
  } catch (err) {
    console.error('Contact inquiry save failed:', err)
    res.status(500).json({ error: 'Failed to save inquiry' })
    return
  }

  if (!config.resendApiKey) {
    console.warn('RESEND_API_KEY missing — inquiry saved to admin only', inquiry.id)
    res.status(200).json({ ok: true, id: inquiry.id, emailSent: false })
    return
  }

  try {
    const result = await sendContactInquiry(payload)
    await prisma.contactInquiry.update({
      where: { id: inquiry.id },
      data: { emailId: result.id },
    })
    res.status(200).json({ ok: true, id: inquiry.id, emailId: result.id, emailSent: true })
  } catch (err) {
    console.error('Contact email failed (inquiry still saved):', err)
    res.status(200).json({
      ok: true,
      id: inquiry.id,
      emailSent: false,
      warning: 'Inquiry saved, but email delivery failed',
    })
  }
})
