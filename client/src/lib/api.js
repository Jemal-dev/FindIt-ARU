let unauthorizedHandler = null

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler
  return () => {
    if (unauthorizedHandler === handler) unauthorizedHandler = null
  }
}

async function fetchApi(path, requestOptions, method) {
  try {
    return await fetch(path, requestOptions)
  } catch (cause) {
    // Reads are safe to repeat after a transient connection failure. Never
    // replay writes because the server may have completed them before a reset.
    if (method !== 'GET' || cause.name === 'AbortError' || requestOptions.signal?.aborted) throw cause
    await new Promise((resolve) => setTimeout(resolve, 250))
    return fetch(path, requestOptions)
  }
}

export async function apiRequest(path, { body, headers, ...options } = {}) {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const method = (options.method ?? 'GET').toUpperCase()
  let response
  try {
    response = await fetchApi(path, {
      ...options,
      credentials: 'include',
      headers: {
        ...(body === undefined || isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body === undefined ? {} : { body: isFormData ? body : JSON.stringify(body) }),
    }, method)
  } catch (cause) {
    // React Strict Mode and route changes intentionally abort stale requests.
    // Keep cancellation distinct from a real network failure so callers can
    // ignore it without showing a misleading connection error.
    if (cause.name === 'AbortError') throw cause
    const origin = typeof window === 'undefined' ? '' : window.location.origin
    const endpoint = new URL(path, `${origin || 'http://localhost'}/`).pathname
    const error = new Error(`Could not connect to the API for ${method} ${endpoint}. Check that it is running, then try again.`)
    error.cause = cause
    throw error
  }

  let payload = {}
  try {
    payload = await response.json()
  } catch {
    // Responses without JSON are handled through their HTTP status.
  }

  if (response.status === 401) unauthorizedHandler?.()
  if (!response.ok) {
    const error = new Error(payload.error ?? 'The request could not be completed.')
    error.status = response.status
    error.fields = payload.fields ?? {}
    throw error
  }
  return payload
}
