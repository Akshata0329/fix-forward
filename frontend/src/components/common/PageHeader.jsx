import { cn } from '../../utils/cn'

/**
 * Consistent page header for both Citizen (light) and Admin (dark navy) views.
 */
function PageHeader({ eyebrow, title, description, actions, theme = 'citizen', className }) {
  const isAdmin = theme === 'admin'
  const isDark = isAdmin || theme === 'citizenDark'

  return (
    <div
      className={cn(
        'flex flex-col md:flex-row md:items-end justify-between gap-5 mb-8',
        className,
      )}
    >
      <div>
        {eyebrow && (
          <p
            className={cn(
              'text-xs font-semibold uppercase tracking-wider mb-2',
              isAdmin
                ? 'text-admin-emerald'
                : isDark
                  ? 'text-civic-emerald'
                  : 'text-emerald-600',
            )}
          >
            {eyebrow}
          </p>
        )}
        <h1
          className={cn(
            'text-3xl md:text-4xl font-bold tracking-tight',
            isAdmin
              ? 'text-admin-text-primary'
              : isDark
                ? 'text-civic-text-primary'
                : 'text-slate-900',
          )}
        >
          {title}
        </h1>
        {description && (
          <p
            className={cn(
              'mt-2.5 max-w-2xl text-base leading-relaxed',
              isAdmin
                ? 'text-admin-text-muted'
                : isDark
                  ? 'text-civic-text-secondary'
                  : 'text-slate-600',
            )}
          >
            {description}
          </p>
        )}
      </div>

      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  )
}

export default PageHeader
