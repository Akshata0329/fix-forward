import mongoose from 'mongoose'
import User from '../models/User.js'
import ApiError from '../utils/ApiError.js'
import { signAuthToken } from '../utils/jwt.js'

function ensureDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(503, 'Database unavailable. Configure MONGODB_URI and ensure MongoDB is connected.')
  }
}

export function serializeUser(userDoc) {
  if (!userDoc) return null
  const plain = typeof userDoc.toJSON === 'function' ? userDoc.toJSON() : { ...userDoc }
  const id = plain.id || plain._id?.toString()
  return {
    id,
    name: plain.name,
    email: plain.email,
    role: plain.role || 'citizen',
    neighbourhood: plain.neighbourhood || '',
    impactScore: plain.impactScore ?? 0,
    isActive: plain.isActive ?? true,
    createdAt: plain.createdAt,
  }
}

export const defaultUserRepository = {
  async findByEmail(email, { includePassword = false } = {}) {
    ensureDatabaseConnected()
    const query = User.findOne({ email: email.toLowerCase().trim() })
    if (includePassword) {
      query.select('+password')
    }
    return query.exec()
  },

  async findById(id) {
    ensureDatabaseConnected()
    return User.findById(id).exec()
  },

  async incrementTokenVersion(id) {
    ensureDatabaseConnected()
    return User.findByIdAndUpdate(
      id,
      { $inc: { tokenVersion: 1 } },
      { returnDocument: 'after' },
    ).exec()
  },

  async create(data) {
    ensureDatabaseConnected()
    return User.create(data)
  },
}

/**
 * Creates an authentication service with injectable repository and token signer
 * so business logic stays independent of HTTP controllers and testable offline.
 */
export function createAuthService({
  userRepo = defaultUserRepository,
  signToken = signAuthToken,
} = {}) {
  return {
    async register({ name, email, password, neighbourhood = '' }) {
      const normalizedEmail = email.toLowerCase().trim()
      const existing = await userRepo.findByEmail(normalizedEmail)
      if (existing) {
        throw new ApiError(409, 'An account with this email already exists.')
      }

      // Public signup always creates a citizen account; admin elevation is out-of-band.
      const createdUser = await userRepo.create({
        name: name.trim(),
        email: normalizedEmail,
        password,
        neighbourhood: neighbourhood.trim(),
        role: 'citizen',
      })

      const user = serializeUser(createdUser)
      const token = signToken({
        sub: user.id,
        role: user.role,
        ver: createdUser.tokenVersion ?? 0,
      })

      return { user, token }
    },

    async login({ email, password }) {
      const normalizedEmail = email.toLowerCase().trim()
      const userDoc = await userRepo.findByEmail(normalizedEmail, { includePassword: true })

      if (!userDoc) {
        throw new ApiError(401, 'Invalid email or password.')
      }

      if (userDoc.isActive === false) {
        throw new ApiError(403, 'This account has been deactivated.')
      }

      const isMatch = await userDoc.comparePassword(password)
      if (!isMatch) {
        throw new ApiError(401, 'Invalid email or password.')
      }

      const user = serializeUser(userDoc)
      const token = signToken({
        sub: user.id,
        role: user.role,
        ver: userDoc.tokenVersion ?? 0,
      })

      return { user, token }
    },

    async getCurrentUser(userId) {
      const userDoc = await userRepo.findById(userId)
      if (!userDoc) {
        throw new ApiError(404, 'User not found.')
      }
      if (userDoc.isActive === false) {
        throw new ApiError(403, 'This account has been deactivated.')
      }
      return serializeUser(userDoc)
    },

    async logout(userId) {
      const updatedUser = await userRepo.incrementTokenVersion(userId)
      if (!updatedUser) {
        throw new ApiError(404, 'User not found.')
      }
      return true
    },
  }
}

export const authService = createAuthService()
