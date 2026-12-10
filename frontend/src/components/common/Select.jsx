import { cn } from '../../utils/cn'

const CONTROL_CLASSES =
  'w-full rounded-civic-control border bg-civic-surface-raised px-3.5 py-2.5 text-sm text-civic-text-primary transition-colors disabled:cursor-not-allowed disabled:opacity-60'

function Select({ className, invalid = false, children, ...props }) {
  return (
    <select
      className={cn(
        CONTROL_CLASSES,
        invalid
          ? 'border-state-error focus-visible:border-state-error focus-visible:ring-2 focus-visible:ring-state-error/40'
          : 'border-civic-border-strong focus-visible:border-civic-emerald focus-visible:ring-2 focus-visible:ring-focus-ring/40',
        className,
      )}
      aria-invalid={invalid || undefined}
      {...props}
    >
      {children}
    </select>
  )
}

export default Select
