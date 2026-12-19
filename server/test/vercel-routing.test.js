import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'

const here = path.dirname(fileURLToPath(import.meta.url))
const config = JSON.parse(await readFile(path.resolve(here, '../../vercel.json'), 'utf8'))

test('Vercel routes API paths to Express before routing frontend paths to Vite', () => {
  assert.equal(config.services.backend.root, 'server/')
  assert.equal(config.services.backend.framework, 'express')
  assert.equal(config.services.backend.entrypoint, 'src/vercel.js')
  assert.equal(config.services.frontend.root, 'client/')
  assert.equal(config.services.frontend.framework, 'vite')

  assert.deepEqual(config.rewrites.slice(0, 2).map(({ source, destination }) => ({ source, service: destination.service })), [
    { source: '/api', service: 'backend' },
    { source: '/api/(.*)', service: 'backend' },
  ])
  assert.deepEqual(config.rewrites[2], { source: '/(.*)', destination: { service: 'frontend' } })
  assert.deepEqual(config.services.frontend.rewrites, [{ source: '/(.*)', destination: '/index.html' }])
})
