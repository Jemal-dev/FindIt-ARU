import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import { checkDatabaseConnection } from './config/database.js'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/errors.js'
import { authRouter, adminRouter } from './modules/auth/auth.routes.js'
import { itemRouter } from './modules/items/item.routes.js'
import { matchRouter } from './modules/matches/match.routes.js'
import { claimRouter, adminClaimRouter } from './modules/claims/claim.routes.js'
import { notificationRouter } from './modules/notifications/notification.routes.js'
import { catalogRouter } from './modules/admin/catalog.routes.js'
import { adminSettingsRouter } from './modules/admin/settings.routes.js'
import { adminContactRouter, contactRouter } from './modules/contact/contact.routes.js'

export const app = express()

app.disable('x-powered-by')
app.use(cors({
  origin(origin, callback) {
    callback(null, !origin || env.clientOrigins.includes(origin))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type'],
  maxAge: 600,
}))
app.use(express.json({ limit: '16kb', strict: true }))
app.use(cookieParser())

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', service: 'findit-aru-api' })
})

app.get('/api/health/ready', async (_request, response, next) => {
  try {
    const connected = await checkDatabaseConnection()
    if (!connected) return response.status(503).json({ status: 'unavailable', database: 'disconnected' })
    return response.json({ status: 'ready', database: 'connected' })
  } catch (error) {
    return next(error)
  }
})

app.use('/api/auth', authRouter)
app.use('/api/admin/settings', adminSettingsRouter)
app.use('/api/admin/contact-messages', adminContactRouter)
app.use('/api/admin', adminRouter)
app.use('/api/admin/catalog', catalogRouter)
app.use('/api/admin/claims', adminClaimRouter)
app.use('/api/items', itemRouter)
app.use('/api/matches', matchRouter)
app.use('/api/claims', claimRouter)
app.use('/api/notifications', notificationRouter)
app.use('/api/contact', contactRouter)
app.use(notFoundHandler)
app.use(errorHandler)
