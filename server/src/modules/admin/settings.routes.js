import { Router } from 'express'
import { authenticate, authorizeRoles } from '../../middleware/authenticate.js'
import { getAdminSettings } from './settings.controller.js'

export const adminSettingsRouter = Router()

adminSettingsRouter.get('/', authenticate, authorizeRoles('admin'), getAdminSettings)
