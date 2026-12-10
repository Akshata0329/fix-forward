import { useState } from 'react'
import { MapPin, Menu, X, Shield, LogOut, User } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { cn } from '../../utils/cn'
import Button from './Button'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../hooks/useToast'

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Explore Issues', to: '/issues' },
  { label: 'City Pulse', to: '/city-pulse' },
  { label: 'Assistant', to: '/assistant' },
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'About', to: '/#about' },
]

function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { pathname, hash } = useLocation()
  const navigate = useNavigate()
  const { user, isAuthenticated, isAdmin, logout } = useAuth()
  const { showToast } = useToast()

  const isActive = (to) => {
    if (to === '/#about') {
      return pathname === '/' && hash === '#about'
    }
    if (to === '/') {
      return pathname === '/' && hash !== '#about'
    }
    return pathname === to || pathname.startsWith(`${to}/`)
  }

  const handleLogout = async () => {
    await logout()
    setMobileOpen(false)
    showToast('Signed out.', 'info')
    navigate('/')
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-civic-border bg-civic-surface/95 text-civic-text-primary shadow-civic-card backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        {/* Brand Logo */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 shrink-0"
        >
          <div className="rounded-civic-control bg-civic-emerald p-2 shadow-xs">
            <MapPin className="text-civic-on-accent" size={20} />
          </div>
          <span className="text-xl font-bold tracking-tight text-civic-text-primary sm:text-2xl">
            Fix<span className="text-civic-emerald">Forward</span>
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-2 text-sm font-medium lg:flex">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                'rounded-civic-control px-3 py-2 transition-colors hover:bg-civic-surface-raised hover:text-civic-emerald',
                isActive(item.to)
                  ? 'bg-civic-surface-raised font-semibold text-civic-emerald'
                  : 'text-civic-text-secondary',
              )}
              aria-current={isActive(item.to) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-3">
          {isAdmin && (
            <Link
              to="/admin"
              className="hidden items-center gap-1.5 rounded-lg bg-civic-surface-raised px-3 py-1.5 text-xs font-semibold text-civic-emerald transition hover:bg-civic-surface-overlay md:inline-flex"
            >
              <Shield size={14} />
              Admin
            </Link>
          )}

          {isAuthenticated ? (
            <div className="hidden sm:flex items-center gap-2.5">
              <Link
                to="/profile"
                className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-civic-text-secondary transition hover:bg-civic-surface-raised hover:text-civic-emerald"
              >
                <User size={15} className="text-civic-emerald" />
                <span>{user?.name?.split(' ')[0]}</span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-civic-text-muted transition hover:bg-civic-surface-raised hover:text-state-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                title="Sign out"
              >
                <LogOut size={14} />
                Logout
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="hidden px-2 py-1.5 text-sm font-medium text-civic-text-secondary transition hover:text-civic-emerald sm:inline-block"
            >
              Login
            </Link>
          )}

          <Button to="/report" variant="primaryDark" size="sm" className="hidden sm:inline-flex">
            Report an Issue
          </Button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="rounded-lg p-2 text-civic-text-secondary transition hover:bg-civic-surface-raised hover:text-civic-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring lg:hidden"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls="citizen-mobile-navigation"
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      <div
        id="citizen-mobile-navigation"
        className={cn(
          'space-y-3 border-t border-civic-border bg-civic-surface px-4 py-4 sm:px-6 lg:hidden',
          mobileOpen ? 'block' : 'hidden',
        )}
      >
        <nav aria-label="Mobile primary navigation" className="flex flex-col gap-1">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'rounded-civic-control px-3 py-2 text-sm font-medium transition',
                isActive(item.to)
                  ? 'bg-civic-surface-raised font-semibold text-civic-emerald'
                  : 'text-civic-text-secondary hover:bg-civic-surface-raised hover:text-civic-text-primary',
              )}
              aria-current={isActive(item.to) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          ))}
          {isAuthenticated && (
            <Link
              to="/profile"
              onClick={() => setMobileOpen(false)}
              className="rounded-civic-control px-3 py-2 text-sm font-medium text-civic-text-secondary hover:bg-civic-surface-raised hover:text-civic-text-primary"
            >
              Profile ({user?.name})
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-civic-control px-3 py-2 text-sm font-medium text-civic-text-secondary hover:bg-civic-surface-raised hover:text-civic-text-primary"
            >
              <Shield size={15} className="text-civic-emerald" />
              Admin Console
            </Link>
          )}
        </nav>

        <div className="flex flex-col gap-2.5 border-t border-civic-border pt-3 sm:flex-row">
          {isAuthenticated ? (
            <Button
              variant="outlineDark"
              size="sm"
              className="w-full"
              onClick={handleLogout}
            >
              <LogOut size={15} />
              Logout
            </Button>
          ) : (
            <Button
              to="/login"
              variant="outlineDark"
              size="sm"
              className="w-full"
              onClick={() => setMobileOpen(false)}
            >
              Login
            </Button>
          )}
          <Button
            to="/report"
            variant="primaryDark"
            size="sm"
            className="w-full"
            onClick={() => setMobileOpen(false)}
          >
            Report an Issue
          </Button>
        </div>
      </div>
    </header>
  )
}

export default Navbar
