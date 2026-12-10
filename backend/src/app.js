import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import mongoose from 'mongoose'
import { env } from './config/env.js'
import { connectDatabase } from './config/db.js'
import healthRoutes from './routes/health.routes.js'
import authRoutes from './routes/auth.routes.js'
import issueRoutes from './routes/issue.routes.js'
import adminRoutes from './routes/admin.routes.js'
import mediaRoutes from './routes/media.routes.js'
import aiRoutes from './routes/ai.routes.js'
import knowledgeRoutes from './routes/knowledge.routes.js'
import { notFound } from './middleware/notFound.js'
import { errorHandler } from './middleware/errorHandler.js'
import ApiError from './utils/ApiError.js'

const app = express()

function isAllowedCorsOrigin(origin) {
  if (!origin || env.frontendOrigins.includes(origin)) {
    return true
  }
  if (
    env.frontendOrigins.includes('https://fix-forward-o2uu.vercel.app') &&
    /^https:\/\/fix-forward-o2uu(?:-[a-z0-9-]+)*\.vercel\.app$/i.test(origin)
  ) {
    return true
  }
  return false
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }),
)

app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedCorsOrigin(origin)) {
        return callback(null, true)
      }
      return callback(new ApiError(403, 'CORS policy blocked this origin.'))
    },
    credentials: true,
  }),
)

app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true }))

app.use(async (_req, _res, next) => {
  if (env.mongodbUri && mongoose.connection.readyState !== 1) {
    await connectDatabase()
  }
  next()
})

app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'FixForward API',
    health: '/api/health',
  })
})

app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/issues', issueRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/media', mediaRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/knowledge', knowledgeRoutes)

app.use(notFound)
app.use(errorHandler)

export default app
