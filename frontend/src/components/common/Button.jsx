import { Link } from 'react-router-dom'
import { cn } from '../../utils/cn'

const VARIANT_CLASSES = {
  primary:
    'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm focus-visible:ring-emerald-500',
  primaryDark:
    'bg-civic-emerald hover:bg-civic-emerald-hover text-civic-on-accent shadow-sm focus-visible:ring-focus-ring',
  lime:
    'bg-lime-400 hover:bg-lime-300 text-slate-950 font-semibold shadow-sm focus-visible:ring-lime-500',
  limeDark:
    'bg-civic-lime hover:bg-lime-300 text-civic-on-accent font-semibold shadow-sm focus-visible:ring-focus-ring',
  secondary:
    'bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 focus-visible:ring-emerald-500',
  secondaryDark:
    'bg-civic-surface-raised hover:bg-civic-surface-overlay text-civic-text-primary border border-civic-border-strong focus-visible:ring-focus-ring',
  outline:
    'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 focus-visible:ring-slate-400',
  outlineDark:
    'bg-transparent hover:bg-civic-surface-raised text-civic-text-secondary border border-civic-border-strong focus-visible:ring-focus-ring',
  ghost:
    'bg-transparent hover:bg-slate-100 text-slate-700 focus-visible:ring-slate-400',
  ghostDark:
    'bg-transparent hover:bg-civic-surface-raised text-civic-text-secondary focus-visible:ring-focus-ring',
  adminPrimary:
    'bg-admin-emerald hover:bg-emerald-300 text-civic-on-accent font-semibold shadow-sm focus-visible:ring-focus-ring',
  adminOutline:
    'bg-admin-surface-alt hover:bg-admin-surface-raised text-admin-text-secondary border border-admin-border-strong focus-visible:ring-focus-ring',
}

const SIZE_CLASSES = {
  sm: 'px-3.5 py-2 text-sm rounded-civic-control',
  md: 'px-5 py-2.5 text-sm rounded-civic-control',
  lg: 'px-6 py-3 text-base rounded-civic-card',
}

/**
 * Reusable button supporting React Router navigation when `to` is provided.
 */
function Button({
  children,
  variant = 'primary',
  size = 'md',
  to,
  className,
  type = 'button',
  ...props
}) {
  const classes = cn(
    'inline-flex items-center justify-center gap-2 font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
    VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary,
    SIZE_CLASSES[size] || SIZE_CLASSES.md,
    className,
  )

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    )
  }

  return (
    <button type={type} className={classes} {...props}>
      {children}
    </button>
  )
}

export default Button
