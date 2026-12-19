import { Router } from 'express'
import { authenticate, authorizeRoles } from '../../middleware/authenticate.js'
import { requireAllowedOrigin } from '../../middleware/origin-guard.js'
import { createCatalogValue, listCatalog, setCatalogStatus } from './catalog.service.js'

export const catalogRouter = Router()
catalogRouter.use(authenticate, authorizeRoles('admin'))
catalogRouter.get('/', async (_request, response, next) => {
  try { return response.json(await listCatalog()) } catch (error) { return next(error) }
})
catalogRouter.post('/:type', requireAllowedOrigin, async (request, response, next) => {
  try {
    if (!['category', 'location'].includes(request.params.type)) return response.status(404).json({ error: 'Catalog type was not found.' })
    return response.status(201).json({ value: await createCatalogValue(request.params.type, request.body) })
  } catch (error) { return next(error) }
})
catalogRouter.patch('/:type/:recordId/status', requireAllowedOrigin, async (request, response, next) => {
  try {
    if (!['category', 'location'].includes(request.params.type)) return response.status(404).json({ error: 'Catalog type was not found.' })
    return response.json({ value: await setCatalogStatus(request.params.type, request.params.recordId, request.body) })
  } catch (error) { return next(error) }
})
