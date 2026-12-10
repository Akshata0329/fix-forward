import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { User, Mail, Lock, MapPin, AlertCircle } from 'lucide-react'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Badge from '../components/common/Badge'
import Input from '../components/common/Input'
import { useToast } from '../hooks/useToast'
import { useAuth } from '../hooks/useAuth'

function Register() {
  const { showToast } = useToast()
  const { register, isAuthenticated, user } = useAuth()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    name: '',
    email: '',
    neighbourhood: '',
    password: '',
  })
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (isAuthenticated) {
    return <Navigate to={user?.role === 'admin' ? '/admin' : '/dashboard'} replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setServerError('')

    const nextErrors = {}
    if (form.name.trim().length < 2) {
      nextErrors.name = 'Enter your full name (at least 2 characters).'
    }
    if (!form.email.includes('@')) {
      nextErrors.email = 'Enter a valid email address.'
    }
    if (form.password.length < 6) {
      nextErrors.password = 'Password must be at least 6 characters.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setSubmitting(true)
    try {
      const createdUser = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        neighbourhood: form.neighbourhood.trim(),
        password: form.password,
      })
      showToast(`Account created. Welcome, ${createdUser.name}!`, 'success')
      navigate('/dashboard', { replace: true })
    } catch (error) {
      setServerError(error.message || 'Unable to create account right now.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto grid min-h-[65vh] max-w-5xl items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_440px] lg:py-16">
      <div className="hidden max-w-xl lg:block">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-civic-emerald">Join your community</p>
        <p className="text-5xl font-bold leading-[1.05] tracking-[-0.04em] text-civic-text-primary">
          Make local progress <span className="text-civic-lime">visible.</span>
        </p>
        <p className="mt-5 max-w-lg text-base leading-7 text-civic-text-muted">
          Create an account to report civic issues, support neighbours and follow outcomes.
        </p>
      </div>
      <Card variant="citizenDark" className="p-6 sm:p-8">
        <div className="mb-6">
          <Badge variant="darkLime" className="mb-3">Join Your Community</Badge>
          <h1 className="text-2xl font-bold text-civic-text-primary">Create your account</h1>
          <p className="mt-1.5 text-sm text-civic-text-muted">
            Report local issues, support fixes, and track your community activity.
          </p>
        </div>

        {serverError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-state-error/25 bg-state-error/10 p-3.5 text-xs text-red-200"
          >
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="register-name" className="mb-1.5 block text-sm font-semibold text-civic-text-secondary">
              Full Name
            </label>
            <div className="relative">
              <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-civic-text-muted" />
              <Input
                id="register-name"
                type="text"
                autoComplete="name"
                value={form.name}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, name: e.target.value }))
                  setErrors((prev) => ({ ...prev, name: '' }))
                }}
                placeholder="Aarav Sharma"
                className="pl-10"
                invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'register-name-error' : undefined}
              />
            </div>
            {errors.name && <p id="register-name-error" className="mt-1 text-xs text-state-error" role="alert">{errors.name}</p>}
          </div>

          <div>
            <label htmlFor="register-email" className="mb-1.5 block text-sm font-semibold text-civic-text-secondary">
              Email Address
            </label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-civic-text-muted" />
              <Input
                id="register-email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, email: e.target.value }))
                  setErrors((prev) => ({ ...prev, email: '' }))
                }}
                placeholder="you@example.com"
                className="pl-10"
                invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? 'register-email-error' : undefined}
              />
            </div>
            {errors.email && <p id="register-email-error" className="mt-1 text-xs text-state-error" role="alert">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="register-neighbourhood" className="mb-1.5 block text-sm font-semibold text-civic-text-secondary">
              Neighbourhood <span className="font-normal text-civic-text-muted">(Optional)</span>
            </label>
            <div className="relative">
              <MapPin size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-civic-text-muted" />
              <Input
                id="register-neighbourhood"
                type="text"
                value={form.neighbourhood}
                onChange={(e) => setForm((prev) => ({ ...prev, neighbourhood: e.target.value }))}
                placeholder="e.g., Indiranagar"
                className="pl-10"
              />
            </div>
          </div>

          <div>
            <label htmlFor="register-password" className="mb-1.5 block text-sm font-semibold text-civic-text-secondary">
              Password
            </label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-civic-text-muted" />
              <Input
                id="register-password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, password: e.target.value }))
                  setErrors((prev) => ({ ...prev, password: '' }))
                }}
                placeholder="Minimum 6 characters"
                className="pl-10"
                invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'register-password-error' : undefined}
              />
            </div>
            {errors.password && <p id="register-password-error" className="mt-1 text-xs text-state-error" role="alert">{errors.password}</p>}
          </div>

          <Button type="submit" variant="primaryDark" disabled={submitting} className="mt-2 w-full">
            {submitting ? 'Creating Account...' : 'Create Account'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-civic-text-muted">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-civic-emerald hover:text-civic-emerald-hover hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  )
}

export default Register
