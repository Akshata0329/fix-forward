import { useEffect, useRef, useState } from 'react'
import {
  LayoutDashboard,
  ClipboardList,
  BarChart3,
  BookOpen,
  ArrowLeft,
  MapPin,
  Menu,
  X,
  LogOut,
} from 'lucide-react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import Badge from '../components/common/Badge'
import { cn } from '../utils/cn'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'

const ADMIN_NAV = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, exact: true },
  { label: 'Issue Triage', to: '/admin/issues', icon: ClipboardList },
  { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
  { label: 'Knowledge Library', to: '/admin/knowledge', icon: BookOpen },
]

/**
 * Dark-navy operations dashboard shell for civic administrators.
 */
function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const menuButtonRef = useRef(null)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { showToast } = useToast()

  const isActive = (item) => {
    if (item.exact) {
      return pathname === item.to
    }
    return pathname === item.to || pathname.startsWith(`${item.to}/`)
  }

  const handleLogout = async () => {
    await logout()
    showToast('Signed out of Admin Console.', 'info')
    navigate('/login')
  }

  const closeSidebar = () => {
    setSidebarOpen(false)
    if (sidebarOpen) menuButtonRef.current?.focus()
  }

  useEffect(() => {
    if (!sidebarOpen) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false)
        menuButtonRef.current?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [sidebarOpen])

  return (
    <div className="flex min-h-screen bg-admin-bg text-admin-text-primary">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close admin navigation"
          onClick={closeSidebar}
          className="fixed inset-0 z-30 bg-black/70 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        id="admin-sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-admin-border bg-admin-surface transition-[transform,visibility] duration-200 lg:sticky lg:top-0 lg:h-screen lg:visible lg:transition-transform',
          sidebarOpen
            ? 'visible translate-x-0 [transition-delay:0ms,0ms]'
            : 'invisible -translate-x-full [transition-delay:0ms,200ms] lg:translate-x-0 lg:[transition-delay:0ms]',
        )}
      >
        <div className="flex items-center justify-between border-b border-admin-border px-5 py-5">
          <Link to="/admin" className="flex items-center gap-2.5">
            <div className="rounded-civic-control bg-admin-emerald p-2">
              <MapPin className="text-civic-on-accent" size={19} />
            </div>
            <div>
              <span className="block text-lg font-bold leading-none tracking-tight text-admin-text-primary">
                Fix<span className="text-admin-emerald">Forward</span>
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-admin-text-muted">
                Admin Console
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={closeSidebar}
            className="rounded-lg p-2 text-admin-text-muted transition hover:bg-admin-surface-raised hover:text-admin-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring lg:hidden"
            aria-label="Close sidebar"
            aria-controls="admin-sidebar"
          >
            <X size={20} />
          </button>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 space-y-1 p-3">
          <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-admin-text-muted">Operations</p>
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon
            const active = isActive(item)
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={closeSidebar}
                className={cn(
                  'group relative flex items-center gap-3 rounded-lg border px-3.5 py-2.5 text-sm font-medium transition',
                  active
                    ? 'border-admin-emerald/20 bg-admin-emerald/10 text-admin-emerald'
                    : 'border-transparent text-admin-text-muted hover:bg-admin-surface-raised hover:text-admin-text-primary',
                )}
                aria-current={active ? 'page' : undefined}
              >
                {active && <span className="absolute -left-3 h-6 w-0.5 rounded-r-full bg-admin-lime" />}
                <Icon size={18} />
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="space-y-2 border-t border-admin-border p-4">
          {user && (
            <div className="rounded-civic-control border border-admin-border bg-admin-bg/70 px-3.5 py-2">
              <p className="truncate text-xs font-semibold text-admin-text-primary">{user.name}</p>
              <p className="truncate text-[11px] text-admin-text-muted">{user.email}</p>
            </div>
          )}

          <Link
            to="/"
            className="flex items-center gap-2 rounded-civic-control px-3.5 py-2.5 text-sm font-medium text-admin-text-secondary transition hover:bg-admin-surface-raised hover:text-admin-text-primary"
          >
            <ArrowLeft size={16} />
            Citizen Portal
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full cursor-pointer items-center gap-2 rounded-civic-control px-3.5 py-2.5 text-sm font-medium text-admin-text-secondary transition hover:bg-admin-surface-raised hover:text-state-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            <LogOut size={16} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-admin-border bg-admin-bg/92 px-4 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              ref={menuButtonRef}
              className="rounded-lg p-2 text-admin-text-secondary transition hover:bg-admin-surface-raised hover:text-admin-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring lg:hidden"
              aria-label={sidebarOpen ? 'Close admin navigation' : 'Open admin navigation'}
              aria-expanded={sidebarOpen}
              aria-controls="admin-sidebar"
            >
              <Menu size={20} />
            </button>
            <div>
              <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-admin-emerald">FixForward</span>
              <span className="block text-sm font-semibold text-admin-text-primary">Municipal Operations Workspace</span>
            </div>
          </div>

          <Badge variant="adminEmerald">Authenticated Admin</Badge>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AdminLayout
