import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { after, before, test } from 'node:test'

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = randomBytes(48).toString('hex')

const [{ app }, { database }, { env }] = await Promise.all([
  import('../src/app.js'),
  import('../src/config/database.js'),
  import('../src/config/env.js'),
])

let server
let baseUrl
let adminCookie
let studentCookie
const adminEmail = `findit-contact-admin-${randomUUID()}@example.invalid`
const studentEmail = `findit-contact-student-${randomUUID()}@example.invalid`
const submittedEmail = `findit-contact-submission-${randomUUID()}@example.invalid`
const testTokenIds = [randomUUID(), randomUUID()]
let contactMessageId

async function createTestAccount(email, role, tokenId) {
  const [result] = await database.execute(
    'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
    ['Temporary Contact Test', email, 'integration-test-only-unused-hash', role],
  )
  await database.execute('INSERT INTO auth_sessions (token_id, user_id, expires_at) VALUES (?, ?, ?)', [tokenId, result.insertId, new Date(Date.now() + 60 * 60 * 1000)])
  const token = jwt.sign({}, env.jwtSecret, { algorithm: 'HS256', subject: String(result.insertId), jwtid: tokenId, expiresIn: env.jwtExpiresInSeconds })
  return `findit_session=${token}`
}

before(async () => {
  await database.query('SELECT 1')
  server = app.listen(0)
  await new Promise((resolve, reject) => { server.once('listening', resolve); server.once('error', reject) })
  baseUrl = `http://127.0.0.1:${server.address().port}`
  adminCookie = await createTestAccount(adminEmail, 'admin', testTokenIds[0])
  studentCookie = await createTestAccount(studentEmail, 'student', testTokenIds[1])
})

after(async () => {
  if (contactMessageId) await database.execute('DELETE FROM contact_messages WHERE id = ?', [contactMessageId])
  await database.execute('DELETE FROM users WHERE email IN (?, ?)', [adminEmail, studentEmail])
  if (server) await new Promise((resolve) => server.close(resolve))
  await database.end()
})

test('contact messages persist and remain restricted to administrator inbox access', async () => {
  const invalid = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'A', email: 'invalid', subject: 'Hi', message: 'short' }),
  })
  assert.equal(invalid.status, 400)
  const invalidPayload = await invalid.json()
  assert.ok(invalidPayload.fields.name)
  assert.ok(invalidPayload.fields.email)
  assert.ok(invalidPayload.fields.message)

  const submitted = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Test Sender', email: submittedEmail.toUpperCase(), subject: 'FindIt help', message: 'I need assistance with my campus item report.' }),
  })
  assert.equal(submitted.status, 201)
  const submittedPayload = await submitted.json()
  assert.match(submittedPayload.message, /saved/)
  contactMessageId = submittedPayload.contactMessage.id

  const [storedRows] = await database.execute('SELECT name, email, subject, message, status FROM contact_messages WHERE id = ?', [contactMessageId])
  assert.equal(storedRows[0].email, submittedEmail.toLowerCase())
  assert.equal(storedRows[0].status, 'new')

  const anonymousInbox = await fetch(`${baseUrl}/api/admin/contact-messages`)
  assert.equal(anonymousInbox.status, 401)
  const studentInbox = await fetch(`${baseUrl}/api/admin/contact-messages`, { headers: { cookie: studentCookie } })
  assert.equal(studentInbox.status, 403)

  const inbox = await fetch(`${baseUrl}/api/admin/contact-messages?status=new`, { headers: { cookie: adminCookie } })
  assert.equal(inbox.status, 200)
  const inboxPayload = await inbox.json()
  assert.ok(inboxPayload.messages.some((entry) => entry.id === contactMessageId && entry.email === submittedEmail.toLowerCase()))

  const updateStatus = await fetch(`${baseUrl}/api/admin/contact-messages/${contactMessageId}/status`, {
    method: 'PATCH', headers: { cookie: adminCookie, 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'read' }),
  })
  assert.equal(updateStatus.status, 200)
  assert.equal((await updateStatus.json()).contactMessage.status, 'read')
})
