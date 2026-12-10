import { cn } from '../../utils/cn'

function Textarea({ className, invalid = false, ...props }) {
  return (
    <textarea
      className={cn(
        'min-h-28 w-full resize-y rounded-civic-control border bg-civic-surface-raised px-3.5 py-2.5 text-sm text-civic-text-primary placeholder:text-civic-text-muted transition-colors disabled:cursor-not-allowed disabled:opacity-60',
        invalid
          ? 'border-state-error focus-visible:border-state-error focus-visible:ring-2 focus-visible:ring-state-error/40'
          : 'border-civic-border-strong focus-visible:border-civic-emerald focus-visible:ring-2 focus-visible:ring-focus-ring/40',
        className,
      )}
      aria-invalid={invalid || undefined}
      {...props}
    />
  )
}

export default Textarea
