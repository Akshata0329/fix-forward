import { env } from '../config/env.js'
import { getDatabaseHealth } from '../config/db.js'

/**
 * Reports application, Express server, and MongoDB connection health.
 * Returns 200 when database is connected, or 503 when degraded/disconnected.
 */
export function getHealthStatus(_req, res) {
  const database = getDatabaseHealth()
  const isHealthy = database.connected
  const statusCode = isHealthy ? 200 : 503

  res.status(statusCode).json({
    success: isHealthy,
    status: isHealthy ? 'ok' : 'degraded',
    server: 'up',
    environment: env.nodeEnv,
    database,
    timestamp: new Date().toISOString(),
  })
}
