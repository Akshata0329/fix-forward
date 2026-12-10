import ApiError from '../utils/ApiError.js'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateRegister(req, _res, next) {
  const { name, email, password, neighbourhood } = req.body || {}
  const errors = []

  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 80) {
    errors.push('Name must be between 2 and 80 characters.')
  }

  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push('A valid email address is required.')
  }

  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    errors.push('Password must be between 6 and 128 characters.')
  }

  if (neighbourhood !== undefined && (typeof neighbourhood !== 'string' || neighbourhood.trim().length > 100)) {
    errors.push('Neighbourhood must be a string up to 100 characters.')
  }

  if (errors.length > 0) {
    return next(new ApiError(400, 'Invalid registration input.', errors))
  }

  return next()
}

export function validateLogin(req, _res, next) {
  const { email, password } = req.body || {}
  const errors = []

  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    errors.push('A valid email address is required.')
  }

  if (typeof password !== 'string' || password.length === 0) {
    errors.push('Password is required.')
  }

  if (errors.length > 0) {
    return next(new ApiError(400, 'Invalid login input.', errors))
  }

  return next()
}
