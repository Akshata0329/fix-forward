import { Info } from 'lucide-react'
import Badge from './Badge'
import Card from './Card'
import Button from './Button'

/**
 * Transparent status notice for routes/capabilities awaiting backend or AI phases.
 * Ensures no placeholder UI pretends to be connected to live data.
 */
function PlaceholderNotice({
  phaseLabel,
  title,
  description,
  plannedCapabilities = [],
  theme = 'citizen',
  primaryAction,
  secondaryAction,
}) {
  const isAdmin = theme === 'admin'

  return (
    <Card variant={isAdmin ? 'admin' : 'citizenDark'} className="p-6 md:p-8">
      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
        <div
          className={
            isAdmin
              ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-admin-border-strong bg-admin-surface-raised text-admin-emerald'
              : 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-civic-border-strong bg-civic-surface-raised text-civic-emerald'
          }
        >
          <Info size={22} />
        </div>

        <div className="flex-1">
          <div className="mb-2 flex flex-wrap items-center gap-2.5">
            {phaseLabel && (
              <Badge variant={isAdmin ? 'adminEmerald' : 'darkLime'}>{phaseLabel}</Badge>
            )}
          </div>

          <h2 className={isAdmin ? 'text-xl font-bold text-admin-text-primary' : 'text-xl font-bold text-civic-text-primary'}>
            {title}
          </h2>

          <p className={isAdmin ? 'mt-2 text-sm leading-relaxed text-admin-text-secondary' : 'mt-2 text-sm leading-relaxed text-civic-text-secondary'}>
            {description}
          </p>

          {plannedCapabilities.length > 0 && (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {plannedCapabilities.map((item) => (
                <li
                  key={item}
                  className={
                    isAdmin
                      ? 'rounded-lg border border-admin-border bg-admin-surface-alt px-3 py-2 text-xs text-admin-text-secondary'
                      : 'rounded-lg border border-civic-border bg-civic-surface-alt px-3 py-2 text-xs text-civic-text-secondary'
                  }
                >
                  {item}
                </li>
              ))}
            </ul>
          )}

          {(primaryAction || secondaryAction) && (
            <div className="mt-6 flex flex-wrap gap-3">
              {primaryAction && (
                <Button
                  to={primaryAction.to}
                  variant={isAdmin ? 'adminPrimary' : 'primaryDark'}
                  size="sm"
                >
                  {primaryAction.label}
                </Button>
              )}
              {secondaryAction && (
                <Button
                  to={secondaryAction.to}
                  variant={isAdmin ? 'adminOutline' : 'outlineDark'}
                  size="sm"
                >
                  {secondaryAction.label}
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}

export default PlaceholderNotice
