import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './config/env.js'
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

app.use(helmet())

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.frontendOrigins.includes(origin)) {
        return callback(null, true)
      }
      return callback(new ApiError(403, 'CORS policy blocked this origin.'))
    },
    credentials: true,
  }),
)

app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true }))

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
