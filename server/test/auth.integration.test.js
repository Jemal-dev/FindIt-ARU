import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = randomBytes(48).toString('hex')

const [{ app }, { database }] = await Promise.all([
  import('../src/app.js'),
  import('../src/config/database.js'),
])

let server
let baseUrl
const testEmail = `findit-phase3-${randomUUID()}@example.invalid`
const secondTestEmail = `findit-phase3-admin-${randomUUID()}@example.invalid`
const provisionedAdminEmail = `findit-provisioned-admin-${randomUUID()}@example.invalid`
const catalogCategoryName = `Integration Category ${randomUUID()}`
const catalogLocationName = `Integration Location ${randomUUID()}`
const testPassword = 'FindIt-ARU-test-password-2026'
let sessionCookie

before(async () => {
  await database.query('SELECT 1')
  server = app.listen(0)
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  baseUrl = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  await database.execute('DELETE FROM categories WHERE name = ?', [catalogCategoryName])
  await database.execute('DELETE FROM locations WHERE name = ?', [catalogLocationName])
  await database.execute('DELETE FROM users WHERE email IN (?, ?, ?)', [testEmail, secondTestEmail, provisionedAdminEmail])
  await new Promise((resolve) => server?.close(resolve))
  await database.end()
})

test('registration, login, current-user protection, role authorization, and revocable logout', async () => {
  const readiness = await fetch(`${baseUrl}/api/health/ready`)
  assert.equal(readiness.status, 200)
  assert.equal((await readiness.json()).database, 'connected')

  const anonymous = await fetch(`${baseUrl}/api/auth/me`)
  assert.equal(anonymous.status, 401)

  const escalation = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'Test Account', email: testEmail, password: testPassword, role: 'admin' }),
  })
  assert.equal(escalation.status, 400)

  const invalid = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'Test Account', email: testEmail, password: 'weak' }),
  })
  assert.equal(invalid.status, 400)

  const registration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'Test Account', email: testEmail, password: testPassword, role: 'student' }),
  })
  assert.equal(registration.status, 201)
  const registrationPayload = await registration.json()
  assert.equal(registrationPayload.user.role, 'student')
  assert.equal('password' in registrationPayload.user, false)
  assert.equal('password_hash' in registrationPayload.user, false)
  const setCookie = registration.headers.get('set-cookie')
  assert.match(setCookie, /HttpOnly/i)
  assert.match(setCookie, /SameSite=Lax/i)
  sessionCookie = setCookie.split(';')[0]

  const current = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: sessionCookie } })
  assert.equal(current.status, 200)
  assert.equal((await current.json()).user.email, testEmail)

  const profile = await fetch(`${baseUrl}/api/auth/me`, {
    method: 'PATCH', headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'Updated Test Account', email: testEmail }),
  })
  assert.equal(profile.status, 200)
  assert.equal((await profile.json()).user.fullName, 'Updated Test Account')
  const invalidProfile = await fetch(`${baseUrl}/api/auth/me`, {
    method: 'PATCH', headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'A', email: 'bad' }),
  })
  assert.equal(invalidProfile.status, 400)

  const blockedAdminAccess = await fetch(`${baseUrl}/api/admin/session-check`, { headers: { cookie: sessionCookie } })
  assert.equal(blockedAdminAccess.status, 403)

  const blockedRoleChange = await fetch(`${baseUrl}/api/admin/users/${registrationPayload.user.id}/role`, {
    method: 'PATCH',
    headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'admin' }),
  })
  assert.equal(blockedRoleChange.status, 403)

  const blockedStatusChange = await fetch(`${baseUrl}/api/admin/users/${registrationPayload.user.id}/status`, {
    method: 'PATCH',
    headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ isActive: false }),
  })
  assert.equal(blockedStatusChange.status, 403)

  const anonymousRoleChange = await fetch(`${baseUrl}/api/admin/users/${registrationPayload.user.id}/role`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'admin' }),
  })
  assert.equal(anonymousRoleChange.status, 401)

  const anonymousStatusChange = await fetch(`${baseUrl}/api/admin/users/${registrationPayload.user.id}/status`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ isActive: false }),
  })
  assert.equal(anonymousStatusChange.status, 401)

  const blockedCatalogRead = await fetch(`${baseUrl}/api/admin/catalog`, { headers: { cookie: sessionCookie } })
  assert.equal(blockedCatalogRead.status, 403)
  const blockedCatalogCreate = await fetch(`${baseUrl}/api/admin/catalog/category`, {
    method: 'POST', headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Unauthorized category' }),
  })
  assert.equal(blockedCatalogCreate.status, 403)
  const blockedSettings = await fetch(`${baseUrl}/api/admin/settings`, { headers: { cookie: sessionCookie } })
  assert.equal(blockedSettings.status, 403)

  const blockedAdminProvision = await fetch(`${baseUrl}/api/admin/users/admin`, {
    method: 'POST', headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'Provisioned Admin', email: provisionedAdminEmail, password: testPassword }),
  })
  assert.equal(blockedAdminProvision.status, 403)

  await database.execute('UPDATE users SET role = \'admin\' WHERE id = ?', [registrationPayload.user.id])
  const secondRegistration = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'Temporary Role Test', email: secondTestEmail, password: testPassword, role: 'student' }),
  })
  assert.equal(secondRegistration.status, 201)
  const secondUser = (await secondRegistration.json()).user

  const adminCheck = await fetch(`${baseUrl}/api/admin/session-check`, { headers: { cookie: sessionCookie } })
  assert.equal(adminCheck.status, 200)
  const provisionedAdmin = await fetch(`${baseUrl}/api/admin/users/admin`, {
    method: 'POST', headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'Provisioned Admin', email: provisionedAdminEmail, password: testPassword }),
  })
  assert.equal(provisionedAdmin.status, 201, await provisionedAdmin.clone().text())
  const provisionedPayload = await provisionedAdmin.json()
  assert.equal(provisionedPayload.user.role, 'admin')
  assert.equal(provisionedPayload.user.email, provisionedAdminEmail)
  assert.equal('password_hash' in provisionedPayload.user, false)
  assert.equal(provisionedAdmin.headers.get('set-cookie'), null)
  const duplicateAdmin = await fetch(`${baseUrl}/api/admin/users/admin`, {
    method: 'POST', headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ fullName: 'Provisioned Admin', email: provisionedAdminEmail, password: testPassword }),
  })
  assert.equal(duplicateAdmin.status, 409)
  const analytics = await fetch(`${baseUrl}/api/admin/analytics`, { headers: { cookie: sessionCookie } })
  assert.equal(analytics.status, 200)
  const analyticsPayload = await analytics.json()
  assert.ok(Number.isInteger(analyticsPayload.summary.total_reports))
  assert.ok(Array.isArray(analyticsPayload.monthly))

  const catalogCategory = await fetch(`${baseUrl}/api/admin/catalog/category`, {
    method: 'POST', headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: catalogCategoryName }),
  })
  assert.equal(catalogCategory.status, 201)
  const categoryValue = (await catalogCategory.json()).value
  assert.equal(categoryValue.isActive, true)
  const catalogLocation = await fetch(`${baseUrl}/api/admin/catalog/location`, {
    method: 'POST', headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ name: catalogLocationName }),
  })
  assert.equal(catalogLocation.status, 201)
  const locationValue = (await catalogLocation.json()).value
  const deactivateCategory = await fetch(`${baseUrl}/api/admin/catalog/category/${categoryValue.id}/status`, {
    method: 'PATCH', headers: { cookie: sessionCookie, 'content-type': 'application/json' }, body: JSON.stringify({ isActive: false }),
  })
  assert.equal(deactivateCategory.status, 200)
  const publicCategories = await fetch(`${baseUrl}/api/items/categories`)
  assert.equal((await publicCategories.json()).categories.some((entry) => entry.id === categoryValue.id), false)
  const [activeLocationsBeforeChange] = await database.execute('SELECT COUNT(*) AS total FROM locations WHERE is_active = 1')
  const deactivateLocation = await fetch(`${baseUrl}/api/admin/catalog/location/${locationValue.id}/status`, {
    method: 'PATCH', headers: { cookie: sessionCookie, 'content-type': 'application/json' }, body: JSON.stringify({ isActive: false }),
  })
  const canDeactivateLocation = Number(activeLocationsBeforeChange[0].total) > 1
  assert.equal(deactivateLocation.status, canDeactivateLocation ? 200 : 409)
  const publicLocations = await fetch(`${baseUrl}/api/items/locations?q=${encodeURIComponent(catalogLocationName)}`)
  assert.equal((await publicLocations.json()).locations.length, canDeactivateLocation ? 0 : 1)

  const listedUsers = await fetch(`${baseUrl}/api/admin/users?search=${encodeURIComponent(testEmail)}&status=active`, { headers: { cookie: sessionCookie } })
  assert.equal(listedUsers.status, 200)
  const listedPayload = await listedUsers.json()
  assert.equal(listedPayload.users[0].email, testEmail)
  assert.equal('password_hash' in listedPayload.users[0], false)

  let secondCookie = secondRegistration.headers.get('set-cookie').split(';')[0]
  const deactivate = await fetch(`${baseUrl}/api/admin/users/${secondUser.id}/status`, {
    method: 'PATCH',
    headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ isActive: false }),
  })
  assert.equal(deactivate.status, 200)
  assert.equal((await deactivate.json()).user.isActive, false)
  const revokedSecond = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: secondCookie } })
  assert.equal(revokedSecond.status, 401)

  const reactivate = await fetch(`${baseUrl}/api/admin/users/${secondUser.id}/status`, {
    method: 'PATCH',
    headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ isActive: true }),
  })
  assert.equal(reactivate.status, 200)
  assert.equal((await reactivate.json()).user.isActive, true)
  const secondLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: secondTestEmail, password: testPassword }),
  })
  assert.equal(secondLogin.status, 200)
  secondCookie = secondLogin.headers.get('set-cookie').split(';')[0]

  const promote = await fetch(`${baseUrl}/api/admin/users/${secondUser.id}/role`, {
    method: 'PATCH',
    headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'admin' }),
  })
  assert.equal(promote.status, 200)
  assert.equal((await promote.json()).user.role, 'admin')

  const demoteProvisionedAdmin = await fetch(`${baseUrl}/api/admin/users/${provisionedPayload.user.id}/role`, {
    method: 'PATCH', headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'staff' }),
  })
  assert.equal(demoteProvisionedAdmin.status, 200)

  const demote = await fetch(`${baseUrl}/api/admin/users/${registrationPayload.user.id}/role`, {
    method: 'PATCH',
    headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'staff' }),
  })
  assert.equal(demote.status, 200)
  assert.equal((await demote.json()).user.role, 'staff')

  const [remainingAdmins] = await database.execute('SELECT COUNT(*) AS total FROM users WHERE role = \'admin\' AND is_active = 1')
  const protectsLastAdmin = Number(remainingAdmins[0].total) <= 1
  const lastAdminDemotion = await fetch(`${baseUrl}/api/admin/users/${secondUser.id}/role`, {
    method: 'PATCH',
    headers: { cookie: secondCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ role: 'student' }),
  })
  assert.equal(lastAdminDemotion.status, protectsLastAdmin ? 409 : 200)
  const lastAdminDeactivation = await fetch(`${baseUrl}/api/admin/users/${secondUser.id}/status`, {
    method: 'PATCH',
    headers: { cookie: secondCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ isActive: false }),
  })
  assert.equal(lastAdminDeactivation.status, protectsLastAdmin ? 409 : 403)

  await database.execute('UPDATE users SET role = \'student\' WHERE id = ?', [registrationPayload.user.id])

  const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: 'incorrect-password-123' }),
  })
  assert.equal(badLogin.status, 401)

  const login = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: testPassword }),
  })
  assert.equal(login.status, 200)
  const loginPayload = await login.json()
  assert.equal(loginPayload.user.id, registrationPayload.user.id)
  sessionCookie = login.headers.get('set-cookie').split(';')[0]

  const additionalLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: testPassword }),
  })
  assert.equal(additionalLogin.status, 200)
  const additionalCookie = additionalLogin.headers.get('set-cookie').split(';')[0]
  const passwordChange = await fetch(`${baseUrl}/api/auth/password`, {
    method: 'POST', headers: { cookie: sessionCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ currentPassword: testPassword, newPassword: 'FindIt-ARU-new-test-password-2026' }),
  })
  assert.equal(passwordChange.status, 200)
  assert.equal((await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: additionalCookie } })).status, 401)
  const oldPasswordLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: testPassword }),
  })
  assert.equal(oldPasswordLogin.status, 401)
  const newPasswordLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: 'FindIt-ARU-new-test-password-2026' }),
  })
  assert.equal(newPasswordLogin.status, 200)
  sessionCookie = newPasswordLogin.headers.get('set-cookie').split(';')[0]

  const logout = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { cookie: sessionCookie },
  })
  assert.equal(logout.status, 200)

  const revoked = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie: sessionCookie } })
  assert.equal(revoked.status, 401)
})
