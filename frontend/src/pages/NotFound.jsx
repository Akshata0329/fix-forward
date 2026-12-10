import { Compass } from 'lucide-react'
import Button from '../components/common/Button'

function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center text-civic-text-primary">
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-civic-border-strong bg-civic-surface-raised text-civic-emerald">
        <Compass size={32} />
      </div>
      <h1 className="text-3xl font-bold text-civic-text-primary">Page Not Found</h1>
      <p className="mt-3 text-sm leading-relaxed text-civic-text-secondary">
        The route you requested does not exist in FixForward. Return to the home page or browse active community issues.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button to="/" variant="primaryDark">Go Home</Button>
        <Button to="/issues" variant="outlineDark">Explore Issues</Button>
      </div>
    </div>
  )
}

export default NotFound
