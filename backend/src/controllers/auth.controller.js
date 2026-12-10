import { authService } from '../services/auth.service.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, neighbourhood } = req.body
  const result = await authService.register({ name, email, password, neighbourhood })

  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    data: result,
  })
})

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body
  const result = await authService.login({ email, password })

  res.status(200).json({
    success: true,
    message: 'Signed in successfully.',
    data: result,
  })
})

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  })
})

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.user.id)
  res.status(200).json({
    success: true,
    message: 'Signed out successfully.',
  })
})

export const verifyAdminAccess = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      authorized: true,
      role: req.user.role,
    },
  })
})
