import mongoose from 'mongoose'
import { env } from './env.js'

const READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
}

const CONNECTION_FAILURE_MESSAGE =
  'MongoDB connection failed. Check network access and authentication settings.'
const CONFIGURATION_FAILURE_MESSAGE =
  'MongoDB connection configuration is invalid. Check MONGODB_URI.'

let lastConnectionError = null
let lastConnectionStatus = null

/**
 * Connects to MongoDB via Mongoose using MONGODB_URI.
 * Never fabricates a connection string or claims success when unavailable.
 */
export async function connectDatabase() {
  if (!env.mongodbUri) {
    lastConnectionError = 'MONGODB_URI is not configured.'
    lastConnectionStatus = 'not_configured'
    return {
      connected: false,
      status: 'not_configured',
      error: lastConnectionError,
    }
  }

  try {
    if (mongoose.connection.readyState === 2) {
      await mongoose.connection.asPromise()
    } else if (mongoose.connection.readyState !== 1) {
      await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 5000,
      })
    }
    lastConnectionError = null
    lastConnectionStatus = 'connected'
    return {
      connected: true,
      status: 'connected',
      host: mongoose.connection.host,
      name: mongoose.connection.name,
    }
  } catch (error) {
    const invalidConfiguration = [
      'MongoParseError',
      'MongoInvalidArgumentError',
    ].includes(error.name)
    lastConnectionStatus = invalidConfiguration ? 'invalid_configuration' : 'disconnected'
    lastConnectionError = invalidConfiguration
      ? CONFIGURATION_FAILURE_MESSAGE
      : CONNECTION_FAILURE_MESSAGE
    return {
      connected: false,
      status: lastConnectionStatus,
      error: lastConnectionError,
    }
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect()
  }
}

export function getDatabaseHealth() {
  const readyState = mongoose.connection.readyState
  const isConnected = readyState === 1

  return {
    configured: Boolean(env.mongodbUri),
    connected: isConnected,
    status: !env.mongodbUri && !isConnected
      ? 'not_configured'
      : !isConnected && readyState === 0 && lastConnectionStatus === 'invalid_configuration'
        ? 'invalid_configuration'
        : READY_STATES[readyState] || 'unknown',
    ...(lastConnectionError && !isConnected ? { error: lastConnectionError } : {}),
  }
}
