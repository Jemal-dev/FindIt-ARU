import assert from 'node:assert/strict'
import test from 'node:test'
import { AppError } from '../src/middleware/errors.js'
import { validateContactListQuery, validateContactMessage } from '../src/modules/contact/contact.service.js'

const validMessage = {
  name: '  Jemal  Woyeso ',
  phone: '+251 926 147 550',
  email: '  JEMAL@example.edu.et ',
  subject: 'Question about reports',
  message: 'Please help me understand how to update my report.',
}

test('contact submission validates fields and normalizes identity text', () => {
  assert.deepEqual(validateContactMessage(validMessage), {
    name: 'Jemal Woyeso', phone: '+251 926 147 550', email: 'jemal@example.edu.et',
    subject: 'Question about reports', message: 'Please help me understand how to update my report.',
  })
  assert.equal(validateContactMessage({ ...validMessage, phone: '' }).phone, null)
})

test('contact submission rejects invalid email, short messages, and unknown fields', () => {
  assert.throws(() => validateContactMessage({ ...validMessage, email: 'bad-email' }), (error) => error instanceof AppError && Boolean(error.fields.email))
  assert.throws(() => validateContactMessage({ ...validMessage, message: 'Short' }), (error) => error instanceof AppError && Boolean(error.fields.message))
  assert.throws(() => validateContactMessage({ ...validMessage, role: 'admin' }), (error) => error instanceof AppError && Boolean(error.fields.role))
  assert.throws(() => validateContactMessage({ ...validMessage, phone: 'abc123' }), (error) => error instanceof AppError && Boolean(error.fields.phone))
})

test('admin contact inbox filters and pagination are validated', () => {
  assert.deepEqual(validateContactListQuery({ status: 'new', page: '2', limit: '10' }), { status: 'new', page: 2, limit: 10 })
  assert.throws(() => validateContactListQuery({ status: 'private' }), AppError)
  assert.throws(() => validateContactListQuery({ limit: '100' }), AppError)
})
