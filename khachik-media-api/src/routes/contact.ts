import { Router } from 'express'
import { sendContactInquiry } from '../email.js'
import { prisma } from '../db.js'
import { contactSchema } from '../validation.js'

export const contactRouter = Router()

contactRouter.post('/', async (req, res) => {
  const parsed = contactSchema.safeParse(req.body)
  if (!parsed.success) {
    // Keep client copy non-technical — validation details stay server-side.
    res.status(400).json({ error: 'Please check your details and try again.' })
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
    res.status(500).json({ error: 'Something went wrong. Please try again in a moment.' })
    return
  }

  // Visitor always gets a calm success once the inquiry is saved.
  res.status(200).json({ ok: true, id: inquiry.id })

  // Email is best-effort and never blocks / never surfaces to the visitor.
  void sendContactInquiry(payload)
    .then(async (result) => {
      await prisma.contactInquiry.update({
        where: { id: inquiry.id },
        data: { emailId: result.id },
      })
    })
    .catch((err) => {
      console.error('Contact email failed (inquiry still saved):', err)
    })
})