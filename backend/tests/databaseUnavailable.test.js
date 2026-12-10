import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { notFound } from '../src/middleware/notFound.js'

const originalMongoUri = process.env.MONGODB_URI
process.env.MONGODB_URI = ''

const [{ default: app }, database, { errorHandler }] = await Promise.all([
  import('../src/app.js'),
  import('../src/config/db.js'),
  import('../src/middleware/errorHandler.js'),
])

if (originalMongoUri === undefined) {
  delete process.env.MONGODB_URI
} else {
  process.env.MONGODB_URI = originalMongoUri
}

test('database-unavailable health and issue APIs return explicit degraded responses', async () => {
  const connection = await database.connectDatabase()
  assert.equal(connection.connected, false)
  assert.equal(connection.status, 'not_configured')
  assert.equal(database.getDatabaseHealth().status, 'not_configured')

  const server = createServer(app)
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })

  const address = server.address()
  const baseUrl = `http://127.0.0.1:${address.port}`
  try {
    const healthResponse = await fetch(`${baseUrl}/api/health`)
    const health = await healthResponse.json()
    assert.equal(healthResponse.status, 503)
    assert.equal(health.success, false)
    assert.equal(health.database.configured, false)

    const issuesResponse = await fetch(`${baseUrl}/api/issues`)
    const issues = await issuesResponse.json()
    assert.equal(issuesResponse.status, 503)
    assert.equal(issues.success, false)
    assert.match(issues.message, /Database unavailable/)
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve())
    })
  }
})

test('database driver connection errors become sanitized retryable responses', () => {
  const rawConnectionDetail = 'mongodb://private-user:private-password@db.example'
  const error = Object.assign(
    new Error(`Server selection failed for ${rawConnectionDetail}`),
    { name: 'MongoServerSelectionError' },
  )
  let responseBody
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      responseBody = body
      return this
    },
  }

  errorHandler(error, {}, response, () => {})

  assert.equal(response.statusCode, 503)
  assert.equal(responseBody.message, 'Database temporarily unavailable. Please retry shortly.')
  assert.equal(JSON.stringify(responseBody).includes(rawConnectionDetail), false)
  assert.equal('stack' in responseBody, false)
})

test('unexpected and cast errors do not expose internal messages, values, or stacks', () => {
  const privateDetail = 'private database value must not be returned'
  let responseBody
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      responseBody = body
      return this
    },
  }

  errorHandler(new Error(privateDetail), {}, response, () => {})
  assert.equal(response.statusCode, 500)
  assert.equal(responseBody.message, 'Internal server error')
  assert.equal(JSON.stringify(responseBody).includes(privateDetail), false)
  assert.equal('stack' in responseBody, false)

  const castError = Object.assign(new Error('Cast failed for secret-value'), {
    name: 'CastError',
    path: '_id',
    value: 'secret-value',
  })
  errorHandler(castError, {}, response, () => {})
  assert.equal(response.statusCode, 400)
  assert.equal(responseBody.message, 'Invalid request identifier.')
  assert.equal(JSON.stringify(responseBody).includes('secret-value'), false)
})

test('not-found responses do not reflect request paths or query values', () => {
  let responseBody
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code
      return this
    },
    json(body) {
      responseBody = body
      return this
    },
  }
  let error

  notFound(
    { method: 'GET', originalUrl: '/missing?token=private-value' },
    response,
    (nextError) => { error = nextError },
  )
  errorHandler(error, {}, response, () => {})

  assert.equal(response.statusCode, 404)
  assert.equal(responseBody.message, 'Route not found.')
  assert.equal(JSON.stringify(responseBody).includes('private-value'), false)
})
