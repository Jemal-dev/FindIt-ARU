import assert from 'node:assert/strict'
import test from 'node:test'
import { authorizeRoles } from '../src/middleware/authenticate.js'
import { validateAdminAccount, validateRoleChange, validateUserListQuery, validateUserStatus } from '../src/modules/admin/roles.validation.js'
import { validateLogin, validatePasswordChange, validateProfile, validateRegistration } from '../src/modules/auth/auth.validation.js'

test('registration normalizes identity fields and defaults to student', () => {
  const result = validateRegistration({
    fullName: '  Aster   Bekele ',
    email: ' ASTER@ARU.EDU.ET ',
    password: 'a-long-secure-passphrase',
  })
  assert.deepEqual(result.value, {
    fullName: 'Aster Bekele',
    email: 'aster@aru.edu.et',
    password: 'a-long-secure-passphrase',
    role: 'student',
  })
})

test('public registration rejects administrator and unsupported roles', () => {
  for (const role of ['admin', 'visitor', null]) {
    const result = validateRegistration({ fullName: 'Test Person', email: 'test@example.org', password: 'a-long-secure-passphrase', role })
    assert.equal(result.fields.role, 'Choose student, instructor, or staff.')
  }
})

test('registration reports weak passwords and unrecognized fields', () => {
  const result = validateRegistration({ fullName: 'A', email: 'invalid', password: 'short', isAdmin: true })
  assert.ok(result.fields.fullName)
  assert.ok(result.fields.email)
  assert.ok(result.fields.password)
  assert.ok(result.fields.isAdmin)
})

test('login requires a valid email and a supplied password', () => {
  const result = validateLogin({ email: 'not-an-email', password: '' })
  assert.ok(result.fields.email)
  assert.ok(result.fields.password)
})

test('profile and password changes validate identity details and reject weak passwords', () => {
  assert.deepEqual(validateProfile({ fullName: '  Hana   Ali ', email: ' HANA@ARU.EDU.ET ' }).value, { fullName: 'Hana Ali', email: 'hana@aru.edu.et' })
  assert.ok(validateProfile({ fullName: 'H', email: 'invalid' }).fields.fullName)
  assert.deepEqual(validatePasswordChange({ currentPassword: 'current-pass', newPassword: 'new-long-password' }).value, { currentPassword: 'current-pass', newPassword: 'new-long-password' })
  assert.ok(validatePasswordChange({ currentPassword: 'same-pass', newPassword: 'same-pass' }).fields.newPassword)
  assert.ok(validatePasswordChange({ currentPassword: 'ok', newPassword: 'short' }).fields.newPassword)
})

test('role changes accept exactly the supported roles and positive IDs', () => {
  for (const role of ['student', 'instructor', 'staff', 'admin']) {
    assert.deepEqual(validateRoleChange('42', { role }).value, { userId: '42', role })
  }
  assert.ok(validateRoleChange('0', { role: 'admin' }).fields.userId)
  assert.ok(validateRoleChange('42', { role: 'owner' }).fields.role)
})

test('administrator user filters and activation changes validate all supported values', () => {
  assert.deepEqual(validateUserListQuery({ search: '  aria ', role: 'staff', status: 'inactive', page: '2', limit: '25' }), {
    search: 'aria', role: 'staff', status: 'inactive', page: 2, limit: 25,
  })
  assert.throws(() => validateUserListQuery({ role: 'visitor' }), { status: 400 })
  assert.deepEqual(validateUserStatus('7', { isActive: false }), { userId: '7', isActive: false })
  assert.throws(() => validateUserStatus('0', { isActive: true }), { status: 400 })
  assert.throws(() => validateUserStatus('7', { isActive: 'false' }), { status: 400 })
})

test('administrator account provisioning validates identity, password strength, and accepted fields', () => {
  assert.deepEqual(validateAdminAccount({ fullName: '  Admin   Person ', email: ' ADMIN@ARU.EDU.ET ', password: 'a-strong-admin-password' }).value, {
    fullName: 'Admin Person', email: 'admin@aru.edu.et', password: 'a-strong-admin-password',
  })
  const invalid = validateAdminAccount({ fullName: 'A', email: 'invalid', password: 'weak', role: 'admin' })
  assert.ok(invalid.fields.fullName)
  assert.ok(invalid.fields.email)
  assert.ok(invalid.fields.password)
  assert.ok(invalid.fields.role)
})

test('administrator-only middleware denies students and allows administrators', () => {
  const guard = authorizeRoles('admin')
  let denied
  guard({ user: { role: 'student' } }, {}, (error) => { denied = error })
  assert.equal(denied.status, 403)

  let allowed = false
  guard({ user: { role: 'admin' } }, {}, (error) => { allowed = !error })
  assert.equal(allowed, true)
})
