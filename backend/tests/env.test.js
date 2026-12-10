import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const backendDirectory = fileURLToPath(new URL('..', import.meta.url))
const validationScript = "import { validateEnv } from './src/config/env.js'; validateEnv()"
const baseEnvironment = {
  ...process.env,
  NODE_ENV: 'production',
  MONGODB_URI: 'mongodb://test-only.invalid/fixforward',
  JWT_SECRET: 'test-only-secret-long-enough-for-production-validation',
  FRONTEND_URL: 'https://fixforward.test',
  AI_PROVIDER: 'openai',
  AI_EMBEDDING_PROVIDER: 'openai',
}

function runValidation(environment) {
  return spawnSync(
    process.execPath,
    ['--input-type=module', '-e', validationScript],
    {
      cwd: backendDirectory,
      env: environment,
      encoding: 'utf8',
    },
  )
}

test('production environment validation requires safe core configuration', () => {
  const missingSecret = runValidation({ ...baseEnvironment, JWT_SECRET: '' })
  assert.notEqual(missingSecret.status, 0)
  assert.match(missingSecret.stderr, /JWT_SECRET must be configured in production/)
  assert.equal(missingSecret.stderr.includes(baseEnvironment.JWT_SECRET), false)

  const weakSecret = runValidation({ ...baseEnvironment, JWT_SECRET: 'short' })
  assert.notEqual(weakSecret.status, 0)
  assert.match(weakSecret.stderr, /at least 32 bytes/)
  assert.equal(weakSecret.stderr.includes('short'), false)

  const httpOrigin = runValidation({ ...baseEnvironment, FRONTEND_URL: 'http://fixforward.test' })
  assert.notEqual(httpOrigin.status, 0)
  assert.match(httpOrigin.stderr, /HTTPS origins/)

  const validConfiguration = runValidation(baseEnvironment)
  assert.equal(validConfiguration.status, 0, validConfiguration.stderr)
})
