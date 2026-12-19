import { env } from '../config/env.js'

export function requireAllowedOrigin(request, response, next) {
  const origin = request.get('origin')
  if (!origin || env.clientOrigins.includes(origin)) return next()

  response.status(403).json({ error: 'This request origin is not allowed.' })
}
