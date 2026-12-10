import { cn } from '../../utils/cn'

const CARD_VARIANTS = {
  citizen: 'bg-white border border-slate-200 rounded-2xl shadow-xs',
  citizenInteractive:
    'bg-white border border-slate-200 rounded-2xl hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200',
  citizenDark:
    'bg-civic-surface border border-civic-border rounded-civic-card text-civic-text-primary shadow-civic-card',
  citizenDarkInteractive:
    'bg-civic-surface border border-civic-border rounded-civic-card text-civic-text-primary shadow-civic-card transition-all duration-200 hover:-translate-y-0.5 hover:border-civic-border-strong hover:shadow-civic-raised',
  admin:
    'bg-admin-surface border border-admin-border rounded-civic-card text-admin-text-primary shadow-civic-card',
}

/**
 * Surface card with legacy citizen variants and token-backed dark variants.
 */
function Card({ children, variant = 'citizen', className, ...props }) {
  return (
    <div
      className={cn(CARD_VARIANTS[variant] || CARD_VARIANTS.citizen, className)}
      {...props}
    >
      {children}
    </div>
  )
}

export default Card
