import { env } from '../../config/env.js'
import { changeUserPassword, loginUser, registerUser, revokeToken, updateUserProfile } from './auth.service.js'
import { validateLogin, validatePasswordChange, validateProfile, validateRegistration } from './auth.validation.js'

const COOKIE_NAME = 'findit_session'
const cookieOptions = {
  httpOnly: true,
  secure: env.nodeEnv === 'production',
  sameSite: 'lax',
  path: '/api',
}

function issueSession(response, session) {
  response.cookie(COOKIE_NAME, session.token, {
    ...cookieOptions,
    maxAge: env.jwtExpiresInSeconds * 1000,
    expires: session.expiresAt,
  })
}

function clearSession(response) {
  response.clearCookie(COOKIE_NAME, cookieOptions)
}

function setValidationResult(response, validation) {
  if (!validation.fields) return false
  response.status(400).json({ error: 'Please correct the highlighted fields.', fields: validation.fields })
  return true
}

export async function register(request, response, next) {
  const validation = validateRegistration(request.body)
  if (setValidationResult(response, validation)) return
  try {
    const session = await registerUser(validation.value)
    issueSession(response, session)
    return response.status(201).json({ user: session.user })
  } catch (error) {
    return next(error)
  }
}

export async function login(request, response, next) {
  const validation = validateLogin(request.body)
  if (setValidationResult(response, validation)) return
  try {
    const session = await loginUser(validation.value)
    issueSession(response, session)
    return response.json({ user: session.user })
  } catch (error) {
    return next(error)
  }
}

export async function logout(request, response, next) {
  const token = request.cookies?.[COOKIE_NAME]
  try {
    if (token) await revokeToken(token)
    clearSession(response)
    return response.json({ message: 'You have been signed out.' })
  } catch (error) {
    return next(error)
  }
}

export function currentUser(request, response) {
  return response.json({ user: request.user })
}

export async function updateProfile(request, response, next) {
  const validation = validateProfile(request.body)
  if (setValidationResult(response, validation)) return
  try { return response.json({ user: await updateUserProfile(request.user.id, validation.value) }) } catch (error) { return next(error) }
}

export async function changePassword(request, response, next) {
  const validation = validatePasswordChange(request.body)
  if (setValidationResult(response, validation)) return
  try {
    await changeUserPassword(request.user.id, request.sessionId, validation.value)
    return response.json({ message: 'Your password has been changed. Other active sessions have been signed out.' })
  } catch (error) { return next(error) }
}

export function adminSessionCheck(request, response) {
  return response.json({ authorized: true, user: request.user })
}
