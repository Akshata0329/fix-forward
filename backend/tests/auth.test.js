import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import express from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import User from '../src/models/User.js'
import { signAuthToken, verifyAuthToken } from '../src/utils/jwt.js'
import { createAuthService } from '../src/services/auth.service.js'
import {
  createAuthenticateMiddleware,
  authorize,
} from '../src/middleware/auth.middleware.js'
import { createRateLimitMiddleware } from '../src/middleware/rateLimit.middleware.js'
import { createAuthRouter } from '../src/routes/auth.routes.js'
import { errorHandler } from '../src/middleware/errorHandler.js'
import { validateRegister, validateLogin } from '../src/middleware/validateAuth.js'
import app from '../src/app.js'

const TEST_SECRET = 'test-only-jwt-signing-secret-do-not-use-in-prod'

function createMockUserRepo() {
  const store = new Map()
  let seq = 1

  return {
    async findByEmail(email) {
      const target = email.toLowerCase().trim()
      for (const user of store.values()) {
        if (user.email === target) return user
      }
      return null
    },
    async findById(id) {
      return store.get(id) || null
    },
    async create({ name, email, password, neighbourhood = '', role = 'citizen' }) {
      const id = `user-${seq++}`
      const passwordHash = await bcrypt.hash(password, 10)
      const record = {
        id,
        name,
        email: email.toLowerCase().trim(),
        password: passwordHash,
        neighbourhood,
        role,
        impactScore: 0,
        tokenVersion: 0,
        isActive: true,
        createdAt: new Date().toISOString(),
        async comparePassword(candidate) {
          return bcrypt.compare(candidate, this.password)
        },
        toJSON() {
          const { password: _pw, ...rest } = this
          return rest
        },
      }
      store.set(id, record)
      return record
    },
    async incrementTokenVersion(id) {
      const user = store.get(id)
      if (!user) return null
      user.tokenVersion += 1
      return user
    },
  }
}

function invokeExpressApp(method, url, body = null, headers = {}, appInstance = app, remoteAddress = '127.0.0.1') {
  return new Promise((resolve) => {
    const payload = body === null ? null : (typeof body === 'string' ? body : JSON.stringify(body))
    const req = payload === null ? Readable.from([]) : Readable.from([Buffer.from(payload)])
    req.method = method
    req.url = url
    req.originalUrl = url
    req.headers = { ...headers }
    if (payload !== null) {
      req.headers['content-type'] = req.headers['content-type'] || 'application/json'
      req.headers['content-length'] = String(Buffer.byteLength(payload))
    }
    req.socket = { remoteAddress }
    req.connection = req.socket

    const res = new EventEmitter()
    res.statusCode = 200
    res.locals = {}
    const resHeaders = {}
    res.setHeader = (k, v) => {
      resHeaders[k.toLowerCase()] = v
    }
    res.getHeader = (k) => resHeaders[k.toLowerCase()]
    res.removeHeader = (k) => {
      delete resHeaders[k.toLowerCase()]
    }
    res.status = (code) => {
      res.statusCode = code
      return res
    }
    res.json = (data) => {
      resolve({ status: res.statusCode, headers: resHeaders, body: data })
      return res
    }
    res.end = (chunk) => {
      resolve({ status: res.statusCode, headers: resHeaders, body: chunk?.toString() })
    }

    appInstance(req, res)
  })
}

test('User Mongoose model validates fields, hashes password via pre-save hook, and strips password on toJSON', async () => {
  const invalidUser = new User({ name: 'A', email: 'not-an-email', password: '123' })
  await assert.rejects(invalidUser.validate(), (validationError) => {
    assert.ok(validationError.errors.name)
    assert.ok(validationError.errors.email)
    assert.ok(validationError.errors.password)
    return true
  })

  const validUser = new User({
    name: 'Meera Nair',
    email: 'MEERA@EXAMPLE.COM',
    password: 'password123',
    role: 'citizen',
  })
  await validUser.validate()

  // Trigger Mongoose pre('save') hashPassword hook directly without a DB socket
  const saveMiddleware = User.schema.s.hooks._pres.get('save')
  const hashHookEntry = saveMiddleware.find((entry) => entry.fn?.name === 'hashPassword')
  assert.ok(hashHookEntry, 'Expected hashPassword pre-save hook to be registered')
  await hashHookEntry.fn.call(validUser)

  assert.notEqual(validUser.password, 'password123')
  assert.equal(await validUser.comparePassword('password123'), true)
  assert.equal(await validUser.comparePassword('wrongpass'), false)

  const json = validUser.toJSON()
  assert.equal(json.password, undefined)
  assert.equal(json.email, 'meera@example.com')
  assert.equal(json.role, 'citizen')
})

test('User JSON transform preserves the id when a nested projection omits _id', () => {
  const user = new User({
    name: 'Isolated Test User',
    email: 'isolated@example.com',
    password: 'password123',
    role: 'admin',
  })
  const transform = User.schema.options.toJSON.transform
  const projected = transform(user, { name: user.name, role: user.role })

  assert.equal(projected.id, user._id.toString())
  assert.equal(projected._id, undefined)
})

test('JWT utility signs, verifies, rejects expired/invalid tokens, and rejects missing secret', () => {
  assert.throws(
    () => signAuthToken({ sub: 'u1' }, { secret: '' }),
    /JWT_SECRET is missing/,
  )

  const token = signAuthToken({ sub: 'u1', role: 'citizen' }, { secret: TEST_SECRET, expiresIn: '1h' })
  const decoded = verifyAuthToken(token, { secret: TEST_SECRET })
  assert.equal(decoded.sub, 'u1')
  assert.equal(decoded.role, 'citizen')

  const unexpectedAlgorithmToken = jwt.sign(
    { sub: 'u1' },
    TEST_SECRET,
    { algorithm: 'HS384' },
  )
  assert.throws(
    () => verifyAuthToken(unexpectedAlgorithmToken, { secret: TEST_SECRET }),
    /Invalid authentication token/,
  )

  assert.throws(
    () => verifyAuthToken(`${token}tampered`, { secret: TEST_SECRET }),
    /Invalid authentication token/,
  )

  const expiredToken = signAuthToken({ sub: 'u1' }, { secret: TEST_SECRET, expiresIn: -10 })
  assert.throws(
    () => verifyAuthToken(expiredToken, { secret: TEST_SECRET }),
    /Session expired/,
  )
})

test('AuthService registers citizens securely, prevents duplicate email & role escalation, and authenticates login', async () => {
  const userRepo = createMockUserRepo()
  const service = createAuthService({
    userRepo,
    signToken: (payload) => signAuthToken(payload, { secret: TEST_SECRET }),
  })

  const regResult = await service.register({
    name: 'Rohan Das',
    email: 'Rohan@Example.com',
    password: 'secret123',
    neighbourhood: 'Koramangala',
    role: 'admin',
  })

  assert.equal(regResult.user.role, 'citizen')
  assert.equal(regResult.user.email, 'rohan@example.com')
  assert.equal(regResult.user.password, undefined)
  assert.ok(regResult.token)
  assert.equal(verifyAuthToken(regResult.token, { secret: TEST_SECRET }).ver, 0)

  await assert.rejects(
    () => service.register({ name: 'Duplicate', email: 'rohan@example.com', password: 'secret123' }),
    (err) => err.statusCode === 409,
  )

  const loginResult = await service.login({ email: 'rohan@example.com', password: 'secret123' })
  assert.equal(loginResult.user.id, regResult.user.id)
  assert.ok(loginResult.token)

  await assert.rejects(
    () => service.login({ email: 'rohan@example.com', password: 'wrong' }),
    (err) => err.statusCode === 401,
  )

  const loaded = await service.getCurrentUser(regResult.user.id)
  assert.equal(loaded.name, 'Rohan Das')

  assert.equal(await service.logout(regResult.user.id), true)
  const nextLogin = await service.login({ email: 'rohan@example.com', password: 'secret123' })
  assert.equal(verifyAuthToken(nextLogin.token, { secret: TEST_SECRET }).ver, 1)
})

test('Auth middleware enforces JWT authentication and role-based authorization', async () => {
  const userRepo = createMockUserRepo()
  const citizen = await userRepo.create({
    name: 'Citizen One',
    email: 'citizen@example.com',
    password: 'password123',
    role: 'citizen',
  })
  const admin = await userRepo.create({
    name: 'Admin One',
    email: 'admin@example.com',
    password: 'password123',
    role: 'admin',
  })

  const authenticate = createAuthenticateMiddleware({
    userRepo,
    verifyToken: (token) => verifyAuthToken(token, { secret: TEST_SECRET }),
  })

  // Missing token -> 401
  await new Promise((resolve) => {
    authenticate({ headers: {} }, {}, (err) => {
      assert.equal(err.statusCode, 401)
      resolve()
    })
  })

  // Valid citizen token -> attaches req.user, fails authorize('admin') with 403
  const citizenToken = signAuthToken({ sub: citizen.id, role: 'citizen' }, { secret: TEST_SECRET })
  const citizenReq = { headers: { authorization: `Bearer ${citizenToken}` } }
  await new Promise((resolve) => authenticate(citizenReq, {}, (err) => {
    assert.equal(err, undefined)
    assert.equal(citizenReq.user.role, 'citizen')
    resolve()
  }))

  await new Promise((resolve) => {
    authorize('admin')(citizenReq, {}, (err) => {
      assert.equal(err.statusCode, 403)
      resolve()
    })
  })

  // Valid admin token -> passes authorize('admin')
  const adminToken = signAuthToken({ sub: admin.id, role: 'admin' }, { secret: TEST_SECRET })
  const adminReq = { headers: { authorization: `Bearer ${adminToken}` } }
  await new Promise((resolve) => authenticate(adminReq, {}, (err) => {
    assert.equal(err, undefined)
    resolve()
  }))
  await new Promise((resolve) => {
    authorize('admin')(adminReq, {}, (err) => {
      assert.equal(err, undefined)
      resolve()
    })
  })

  citizen.tokenVersion = 1
  const staleToken = signAuthToken(
    { sub: citizen.id, role: 'citizen', ver: 0 },
    { secret: TEST_SECRET },
  )
  const legacyToken = signAuthToken(
    { sub: citizen.id, role: 'citizen' },
    { secret: TEST_SECRET },
  )
  for (const token of [staleToken, legacyToken]) {
    await new Promise((resolve) => {
      authenticate(
        { headers: { authorization: `Bearer ${token}` } },
        {},
        (err) => {
          assert.equal(err.statusCode, 401)
          resolve()
        },
      )
    })
  }
})

test('Auth input validators reject malformed register and login payloads', () => {
  validateRegister(
    { body: { name: 'X', email: 'bad', password: '12' } },
    {},
    (err) => {
      assert.equal(err.statusCode, 400)
      assert.equal(err.details.length, 3)
    },
  )

  validateLogin(
    { body: { email: 'bad', password: '' } },
    {},
    (err) => {
      assert.equal(err.statusCode, 400)
      assert.equal(err.details.length, 2)
    },
  )
})

test('Express auth routes fail honestly when MongoDB is disconnected or unauthenticated', async () => {
  const unauthMe = await invokeExpressApp('GET', '/api/auth/me')
  assert.equal(unauthMe.status, 401)

  const loginNoDb = await invokeExpressApp('POST', '/api/auth/login', {
    email: 'citizen@example.com',
    password: 'password123',
  })
  assert.equal(loginNoDb.status, 503)
  assert.match(loginNoDb.body.message, /Database unavailable/)
})

test('login route rate-limits repeated attempts from the same IP', async () => {
  const testApp = express()
  testApp.use(express.json())
  testApp.use(
    '/api/auth',
    createAuthRouter({
      loginRateLimit: createRateLimitMiddleware({ windowMs: 60_000, maxRequests: 1 }),
      handlers: {
        register: (_req, res) => res.status(201).json({ success: true }),
        login: (_req, res) => res.status(200).json({ success: true }),
        getMe: (_req, res) => res.status(200).json({ success: true }),
        logout: (_req, res) => res.status(200).json({ success: true }),
        verifyAdminAccess: (_req, res) => res.status(200).json({ success: true }),
      },
    }),
  )
  testApp.use(errorHandler)

  const request = () => invokeExpressApp(
    'POST',
    '/api/auth/login',
    { email: 'test@example.com', password: 'password123' },
    {},
    testApp,
    '192.0.2.17',
  )
  assert.equal((await request()).status, 200)
  assert.equal((await request()).status, 429)
})
