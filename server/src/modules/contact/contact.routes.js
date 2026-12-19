import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { authenticate, authorizeRoles } from '../../middleware/authenticate.js'
import { requireAllowedOrigin } from '../../middleware/origin-guard.js'
import { AppError } from '../../middleware/errors.js'
import { createContactMessage, listContactMessages, updateContactMessageStatus, validateContactListQuery, validateContactMessage } from './contact.service.js'

export const contactRouter = Router()
export const adminContactRouter = Router()

const submissionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many contact messages were submitted. Please wait and try again.' },
})

contactRouter.post('/', requireAllowedOrigin, submissionLimiter, async (request, response, next) => {
  try {
    const message = await createContactMessage(validateContactMessage(request.body))
    return response.status(201).json({ message: 'Your message was saved. The FindIt@ARU team will review it.', contactMessage: message })
  } catch (error) { return next(error) }
})

adminContactRouter.use(authenticate, authorizeRoles('admin'))
adminContactRouter.get('/', async (request, response, next) => {
  try { return response.json(await listContactMessages(validateContactListQuery(request.query))) } catch (error) { return next(error) }
})
adminContactRouter.patch('/:messageId/status', requireAllowedOrigin, async (request, response, next) => {
  try {
    if (!request.body || Object.keys(request.body).some((key) => key !== 'status')) throw new AppError(400, 'Provide a valid message status.')
    const result = await updateContactMessageStatus(request.params.messageId, request.body.status)
    return response.json({ contactMessage: result })
  } catch (error) { return next(error) }
})
