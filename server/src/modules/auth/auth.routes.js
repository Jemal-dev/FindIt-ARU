import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { authenticate, authorizeRoles } from '../../middleware/authenticate.js'
import { requireAllowedOrigin } from '../../middleware/origin-guard.js'
import { adminSessionCheck, changePassword, currentUser, login, logout, register, updateProfile } from './auth.controller.js'
import { adminAnalytics, createAdmin, getUsers, updateUserRole, updateUserStatus } from '../admin/roles.controller.js'

export const authRouter = Router()
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Please wait and try again.' },
})

authRouter.post('/register', requireAllowedOrigin, authLimiter, register)
authRouter.post('/login', requireAllowedOrigin, authLimiter, login)
authRouter.post('/logout', requireAllowedOrigin, logout)
authRouter.get('/me', authenticate, currentUser)
authRouter.patch('/me', requireAllowedOrigin, authenticate, updateProfile)
authRouter.post('/password', requireAllowedOrigin, authenticate, authLimiter, changePassword)

export const adminRouter = Router()
adminRouter.get('/session-check', authenticate, authorizeRoles('admin'), adminSessionCheck)
adminRouter.get('/users', authenticate, authorizeRoles('admin'), getUsers)
adminRouter.post('/users/admin', requireAllowedOrigin, authenticate, authorizeRoles('admin'), authLimiter, createAdmin)
adminRouter.get('/analytics', authenticate, authorizeRoles('admin'), adminAnalytics)
adminRouter.patch('/users/:userId/role', requireAllowedOrigin, authenticate, authorizeRoles('admin'), updateUserRole)
adminRouter.patch('/users/:userId/status', requireAllowedOrigin, authenticate, authorizeRoles('admin'), updateUserStatus)
