import http from 'node:http'
import mongoose from 'mongoose'
import app from './app.js'
import { env, validateEnv } from './config/env.js'
import { connectDatabase, disconnectDatabase } from './config/db.js'

const INITIAL_DB_RETRY_DELAY_MS = 5000
const MAX_DB_RETRY_DELAY_MS = 30000
const SERVER_REQUEST_TIMEOUT_MS = 120000
const SERVER_HEADERS_TIMEOUT_MS = 65000

let dbRetryTimer = null
let dbRetryDelayMs = INITIAL_DB_RETRY_DELAY_MS
let shutdownRequested = false

function scheduleDatabaseRetry() {
  if (!env.mongodbUri || shutdownRequested || dbRetryTimer) return

  const delay = dbRetryDelayMs
  dbRetryDelayMs = Math.min(dbRetryDelayMs * 2, MAX_DB_RETRY_DELAY_MS)
  dbRetryTimer = setTimeout(async () => {
    dbRetryTimer = null
    if (shutdownRequested) return

    const result = await connectDatabase()
    if (result.connected) {
      dbRetryDelayMs = INITIAL_DB_RETRY_DELAY_MS
      console.log(`[db] Reconnected to MongoDB (${result.host}/${result.name})`)
    } else {
      console.warn(`[db] MongoDB retry failed (${result.status}).`)
      if (result.status === 'disconnected') scheduleDatabaseRetry()
    }
  }, delay)
  dbRetryTimer.unref()
}

async function startServer() {
  const warnings = validateEnv()
  for (const warning of warnings) {
    console.warn(`[env] ${warning}`)
  }

  mongoose.connection.on('disconnected', () => {
    console.warn('[db] MongoDB connection lost.')
    scheduleDatabaseRetry()
  })

  const dbResult = await connectDatabase()
  if (dbResult.connected) {
    console.log(`[db] Connected to MongoDB (${dbResult.host}/${dbResult.name})`)
  } else {
    console.warn(`[db] MongoDB unavailable (${dbResult.status}): ${dbResult.error}`)
    if (dbResult.status === 'disconnected') scheduleDatabaseRetry()
  }

  const server = http.createServer(app)
  server.requestTimeout = SERVER_REQUEST_TIMEOUT_MS
  server.headersTimeout = SERVER_HEADERS_TIMEOUT_MS
  server.timeout = SERVER_REQUEST_TIMEOUT_MS

  server.listen(env.port, () => {
    console.log(`[server] FixForward backend listening on port ${env.port} (${env.nodeEnv})`)
  })

  const shutdown = async (signal) => {
    shutdownRequested = true
    if (dbRetryTimer) clearTimeout(dbRetryTimer)
    console.log(`[server] ${signal} received. Closing HTTP server...`)
    server.close(async () => {
      await disconnectDatabase()
      console.log('[server] Shutdown complete.')
      process.exit(0)
    })
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

startServer().catch((error) => {
  console.error('[server] Fatal startup error:', error.message)
  process.exit(1)
})
