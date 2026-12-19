export class AppError extends Error {
  constructor(status, message, fields) {
    super(message)
    this.name = 'AppError'
    this.status = status
    this.fields = fields
  }
}

export function notFoundHandler(_request, response) {
  response.status(404).json({ error: 'Route not found.' })
}

export function errorHandler(error, _request, response, _next) {
  if (error instanceof AppError) {
    const payload = { error: error.message }
    if (error.fields) payload.fields = error.fields
    return response.status(error.status).json(payload)
  }

  if (error?.type === 'entity.parse.failed') {
    return response.status(400).json({ error: 'Request body must contain valid JSON.' })
  }

  if (error?.type === 'entity.too.large') {
    return response.status(413).json({ error: 'Request body is too large.' })
  }

  if (error?.message === 'Origin is not allowed.') {
    return response.status(403).json({ error: 'This request origin is not allowed.' })
  }

  console.error('Unhandled API error:', error)
  return response.status(500).json({ error: 'An unexpected server error occurred.' })
}
