const roles = new Set(['student', 'instructor', 'staff'])
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function checkKeys(input, allowed, fields) {
  for (const key of Object.keys(input)) {
    if (!allowed.includes(key)) fields[key] = 'This field is not accepted.'
  }
}

export function validateRegistration(body) {
  const fields = {}
  if (!isObject(body)) return { fields: { form: 'Provide registration details.' } }
  checkKeys(body, ['fullName', 'email', 'password', 'role'], fields)

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().replace(/\s+/g, ' ') : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  const role = body.role === undefined ? 'student' : body.role

  if (fullName.length < 2 || fullName.length > 120) fields.fullName = 'Enter a name between 2 and 120 characters.'
  if (email.length > 254 || !emailPattern.test(email)) fields.email = 'Enter a valid email address.'
  if (password.length < 12) fields.password = 'Use at least 12 characters.'
  if (Buffer.byteLength(password, 'utf8') > 72) fields.password = 'Password must be 72 bytes or fewer.'
  if (typeof role !== 'string' || !roles.has(role)) fields.role = 'Choose student, instructor, or staff.'

  return Object.keys(fields).length ? { fields } : { value: { fullName, email, password, role } }
}

export function validateLogin(body) {
  const fields = {}
  if (!isObject(body)) return { fields: { form: 'Provide your email and password.' } }
  checkKeys(body, ['email', 'password'], fields)

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (email.length > 254 || !emailPattern.test(email)) fields.email = 'Enter a valid email address.'
  if (!password || Buffer.byteLength(password, 'utf8') > 72) fields.password = 'Enter your password.'

  return Object.keys(fields).length ? { fields } : { value: { email, password } }
}

export function validateProfile(body) {
  const fields = {}
  if (!isObject(body)) return { fields: { form: 'Provide profile details.' } }
  checkKeys(body, ['fullName', 'email'], fields)
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim().replace(/\s+/g, ' ') : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  if (fullName.length < 2 || fullName.length > 120 || /[\u0000-\u001f\u007f]/.test(fullName)) fields.fullName = 'Enter a name between 2 and 120 characters.'
  if (email.length > 254 || !emailPattern.test(email)) fields.email = 'Enter a valid email address.'
  return Object.keys(fields).length ? { fields } : { value: { fullName, email } }
}

export function validatePasswordChange(body) {
  const fields = {}
  if (!isObject(body)) return { fields: { form: 'Provide your current and new password.' } }
  checkKeys(body, ['currentPassword', 'newPassword'], fields)
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : ''
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : ''
  if (!currentPassword || Buffer.byteLength(currentPassword, 'utf8') > 72) fields.currentPassword = 'Enter your current password.'
  if (newPassword.length < 12 || Buffer.byteLength(newPassword, 'utf8') > 72) fields.newPassword = 'Use 12 to 72 characters for your new password.'
  if (currentPassword && currentPassword === newPassword) fields.newPassword = 'Choose a password different from your current password.'
  return Object.keys(fields).length ? { fields } : { value: { currentPassword, newPassword } }
}
