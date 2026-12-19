import { Router } from 'express'
import { authenticate, authorizeRoles } from '../../middleware/authenticate.js'
import { requireAllowedOrigin } from '../../middleware/origin-guard.js'
import { AppError } from '../../middleware/errors.js'
import { cancelClaim, listClaims, reviewClaim, validateClaimDecision, validateClaimId, validateClaimListQuery } from './claim.service.js'

export const claimRouter = Router()

claimRouter.get('/mine', authenticate, async (request, response, next) => {
  try { return response.json({ claims: await listClaims(request.user, 'mine') }) } catch (error) { return next(error) }
})
claimRouter.get('/received', authenticate, async (request, response, next) => {
  try { return response.json({ claims: await listClaims(request.user, 'received') }) } catch (error) { return next(error) }
})
claimRouter.post('/:claimId/cancel', requireAllowedOrigin, authenticate, async (request, response, next) => {
  try { return response.json({ claim: await cancelClaim(request.user.id, validateClaimId(request.params.claimId)) }) } catch (error) { return next(error) }
})
claimRouter.patch('/:claimId/review', requireAllowedOrigin, authenticate, async (request, response, next) => {
  try {
    const claim = await reviewClaim(request.user, validateClaimId(request.params.claimId), validateClaimDecision(request.body))
    if (!claim) throw new AppError(404, 'Ownership claim was not found.')
    return response.json({ claim })
  } catch (error) { return next(error) }
})

export const adminClaimRouter = Router()
adminClaimRouter.get('/', authenticate, authorizeRoles('admin'), async (request, response, next) => {
  try {
    const filters = validateClaimListQuery(request.query)
    return response.json({ claims: await listClaims(request.user, 'admin', filters.status) })
  } catch (error) { return next(error) }
})
adminClaimRouter.patch('/:claimId/review', requireAllowedOrigin, authenticate, authorizeRoles('admin'), async (request, response, next) => {
  try {
    const claim = await reviewClaim(request.user, validateClaimId(request.params.claimId), validateClaimDecision(request.body))
    if (!claim) throw new AppError(404, 'Ownership claim was not found.')
    return response.json({ claim })
  } catch (error) { return next(error) }
})
