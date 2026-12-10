import { cn } from '../../utils/cn'

function FormField({ id, label, hint, error, required = false, children, className }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-civic-text-secondary"
        >
          {label}
          {required && (
            <span className="ml-1 text-state-error" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-sm text-state-error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-civic-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export default FormField
