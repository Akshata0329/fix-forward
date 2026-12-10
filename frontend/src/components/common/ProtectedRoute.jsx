import { ShieldAlert, Loader2 } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import Card from './Card'
import Button from './Button'

/**
 * Route guard enforcing authentication and optional role-based authorization.
 */
function ProtectedRoute({ allowedRoles }) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 bg-civic-bg px-6 text-civic-text-muted">
        <Loader2 size={28} className="animate-spin text-civic-emerald" />
        <p className="text-sm font-medium">Verifying your session...</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return (
      <div className="mx-auto max-w-lg px-6 py-20">
        <Card variant="citizenDark" className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-state-error/20 bg-state-error/10 text-state-error">
            <ShieldAlert size={24} />
          </div>
          <h1 className="text-2xl font-bold text-civic-text-primary">Access Restricted</h1>
          <p className="mt-2 text-sm leading-relaxed text-civic-text-secondary">
            Your account role ({user?.role || 'citizen'}) does not have permission to access this area.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button to="/dashboard" variant="primaryDark">Citizen Dashboard</Button>
            <Button to="/" variant="outlineDark">Home</Button>
          </div>
        </Card>
      </div>
    )
  }

  return <Outlet />
}

export default ProtectedRoute
