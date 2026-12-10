import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Lock, Mail, AlertCircle } from 'lucide-react'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Badge from '../components/common/Badge'
import Input from '../components/common/Input'
import { useToast } from '../hooks/useToast'
import { useAuth } from '../hooks/useAuth'

function Login() {
  const { showToast } = useToast()
  const { login, isAuthenticated, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [form, setForm] = useState({ email: '', password: '' })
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
      const signedInUser = await login({
        email: form.email.trim(),
        password: form.password,
      })
      showToast(`Welcome back, ${signedInUser.name}!`, 'success')
      const fallbackPath = signedInUser.role === 'admin' ? '/admin' : '/dashboard'
      const redirectTo = location.state?.from?.pathname || fallbackPath
      navigate(redirectTo, { replace: true })
    } catch (error) {
      setServerError(error.message || 'Unable to sign in right now.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto grid min-h-[65vh] max-w-5xl items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_420px] lg:py-16">
      <div className="hidden max-w-xl lg:block">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-civic-emerald">FixForward · Community action</p>
        <p className="text-5xl font-bold leading-[1.05] tracking-[-0.04em] text-civic-text-primary">
          A clearer way to move local issues <span className="text-civic-lime">forward.</span>
        </p>
        <p className="mt-5 max-w-lg text-base leading-7 text-civic-text-muted">
          Sign in to follow your reports, support neighbours and see what happens next.
        </p>
      </div>
      <Card variant="citizenDark" className="p-6 sm:p-8">
        <div className="mb-6">
          <Badge variant="darkEmerald" className="mb-3">Citizen & Admin Access</Badge>
          <h1 className="text-2xl font-bold text-civic-text-primary">Sign in to FixForward</h1>
          <p className="mt-1.5 text-sm text-civic-text-muted">
            Track reports, support neighbours, and access your workspace.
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
            <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-civic-text-secondary">
              Email Address
            </label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-civic-text-muted" />
              <Input
                id="login-email"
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
                aria-describedby={errors.email ? 'login-email-error' : undefined}
              />
            </div>
            {errors.email && <p id="login-email-error" className="mt-1 text-xs text-state-error" role="alert">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-sm font-semibold text-civic-text-secondary">
              Password
            </label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-civic-text-muted" />
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={form.password}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, password: e.target.value }))
                  setErrors((prev) => ({ ...prev, password: '' }))
                }}
                placeholder="Enter your password"
                className="pl-10"
                invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? 'login-password-error' : undefined}
              />
            </div>
            {errors.password && <p id="login-password-error" className="mt-1 text-xs text-state-error" role="alert">{errors.password}</p>}
          </div>

          <Button type="submit" variant="primaryDark" disabled={submitting} className="mt-2 w-full">
            {submitting ? 'Signing In...' : 'Sign In'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-civic-text-muted">
          New to FixForward?{' '}
          <Link to="/register" className="font-semibold text-civic-emerald hover:text-civic-emerald-hover hover:underline">
            Create an account
          </Link>
        </p>
      </Card>
    </div>
  )
}

export default Login
