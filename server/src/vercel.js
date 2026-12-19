// Vercel deployments use production cookie and database security behavior for
// both production and preview URLs. Set this before importing env.js/app.js.
if (process.env.VERCEL_ENV === 'production' || process.env.VERCEL_ENV === 'preview') {
  process.env.NODE_ENV = 'production'
}

const [{ app }, { assertRuntimeEnvironment }] = await Promise.all([
  import('./app.js'),
  import('./config/env.js'),
])

assertRuntimeEnvironment()

export default app
