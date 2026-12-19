import assert from 'node:assert/strict'
import test from 'node:test'
import { createInFlightGuard } from '../src/lib/createInFlightGuard.js'

test('in-flight guard skips another submission until the first completes', async () => {
  const runOnce = createInFlightGuard()
  let calls = 0
  let finishFirst
  const firstOperation = new Promise((resolve) => { finishFirst = resolve })

  const firstSubmission = runOnce(async () => {
    calls += 1
    await firstOperation
  })
  const duplicateSubmission = await runOnce(async () => { calls += 1 })

  assert.equal(duplicateSubmission, false)
  assert.equal(calls, 1)

  finishFirst()
  assert.equal(await firstSubmission, true)
  assert.equal(await runOnce(async () => { calls += 1 }), true)
  assert.equal(calls, 2)
})

test('in-flight guard releases after a rejected submission', async () => {
  const runOnce = createInFlightGuard()
  await assert.rejects(runOnce(async () => { throw new Error('request failed') }), /request failed/)
  assert.equal(await runOnce(async () => 'retry'), true)
})
