import { Router } from 'express'
import { authenticate } from '../../middleware/authenticate.js'
import { requireAllowedOrigin } from '../../middleware/origin-guard.js'
import { listUserMatches, respondToMatch, validateMatchDecision, validateMatchId } from './match.service.js'

export const matchRouter = Router()

matchRouter.get('/mine', authenticate, async (request, response, next) => {
  try { return response.json({ matches: await listUserMatches(request.user.id) }) } catch (error) { return next(error) }
})

matchRouter.patch('/:matchId', requireAllowedOrigin, authenticate, async (request, response, next) => {
  try {
    const id = validateMatchId(request.params.matchId)
    const decision = validateMatchDecision(request.body)
    const match = await respondToMatch(request.user.id, id, decision)
    return response.json({ match })
  } catch (error) { return next(error) }
})
