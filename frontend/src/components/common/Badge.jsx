import { cn } from '../../utils/cn'

const BADGE_VARIANTS = {
  emerald: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  lime: 'bg-lime-100 text-lime-800 border border-lime-300',
  neutral: 'bg-slate-100 text-slate-600 border border-slate-200',
  warning: 'bg-amber-50 text-amber-700 border border-amber-200',
  danger: 'bg-red-50 text-red-700 border border-red-200',
  darkEmerald: 'bg-emerald-400/10 text-civic-emerald border border-emerald-400/25',
  darkLime: 'bg-lime-300/10 text-civic-lime border border-lime-300/25',
  darkNeutral: 'bg-civic-surface-raised text-civic-text-secondary border border-civic-border-strong',
  darkWarning: 'bg-amber-400/10 text-state-warning border border-amber-400/25',
  darkDanger: 'bg-red-400/10 text-state-error border border-red-400/25',
  adminEmerald: 'bg-admin-emerald/10 text-admin-emerald border border-admin-emerald/25',
  adminSlate: 'bg-admin-surface-raised text-admin-text-secondary border border-admin-border-strong',
}

/**
 * Compact pill badge for statuses, priorities, categories, and phase labels.
 */
function Badge({ children, variant = 'neutral', className }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full',
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral,
        className,
      )}
    >
      {children}
    </span>
  )
}

export default Badge
