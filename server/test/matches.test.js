import assert from 'node:assert/strict'
import test from 'node:test'
import { AppError } from '../src/middleware/errors.js'
import { validateClaimDecision, validateClaimInput, validateClaimListQuery } from '../src/modules/claims/claim.service.js'
import { matchScore, validateMatchDecision, validateMatchId } from '../src/modules/matches/match.service.js'

const report = {
  category_id: '4', location_name: 'Main library', event_date: '2026-06-05',
  title: 'Black leather wallet', keywords: 'black leather wallet', description: 'Small black leather wallet with a silver snap button.',
}

test('conventional matching scores matching category, language, location, and dates', () => {
  assert.equal(matchScore(report, { ...report }), 100)
  assert.ok(matchScore(report, { ...report, title: 'Black wallet', keywords: 'black leather', description: 'Leather wallet with silver snap', event_date: '2026-06-12' }) >= 65)
  assert.ok(matchScore(report, { ...report, category_id: '2', location_name: 'Science building', event_date: '2026-11-01', title: 'Blue umbrella', keywords: '', description: 'Compact blue umbrella' }) < 35)
})

test('match decisions require an accepted or rejected status and a positive ID', () => {
  assert.equal(validateMatchId('18'), '18')
  assert.equal(validateMatchDecision({ decision: 'accepted' }), 'accepted')
  assert.throws(() => validateMatchId('../1'), AppError)
  assert.throws(() => validateMatchDecision({ decision: 'pending' }), AppError)
})

test('claim input, decisions, and status filters are validated', () => {
  assert.deepEqual(validateClaimInput({ message: 'A scratch is beside the clasp.', contactInfo: 'owner@aru.edu.et' }), {
    message: 'A scratch is beside the clasp.', contactInfo: 'owner@aru.edu.et',
  })
  assert.equal(validateClaimDecision({ decision: 'approved' }), 'approved')
  assert.deepEqual(validateClaimListQuery({ status: 'pending' }), { status: 'pending' })
  assert.throws(() => validateClaimInput({ message: 'Mine', contactInfo: 'x' }), AppError)
  assert.throws(() => validateClaimDecision({ decision: 'suggested' }), AppError)
  assert.throws(() => validateClaimListQuery({ status: 'all' }), AppError)
})
