import { ArrowRight, Users, MapPin } from 'lucide-react'
import Button from '../common/Button'

function CTA() {
  return (
    <section className="relative isolate overflow-hidden border-t border-civic-border bg-civic-bg py-20">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-emerald-400/10 via-transparent to-lime-300/10" />
      <div className="relative mx-auto max-w-7xl px-6 text-center">
        <div className="mb-6 flex justify-center">
          <div className="rounded-civic-card border border-civic-border-strong bg-civic-surface-raised p-4 shadow-civic-card">
            <Users size={36} className="text-civic-lime" />
          </div>
        </div>

        <h2 className="text-3xl font-bold tracking-tight text-civic-text-primary md:text-5xl">
          Your Community Needs You.
        </h2>

        <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-civic-text-secondary">
          Every small action can create a big difference.
          Report an issue, support your neighbours and
          become part of a better community.
        </p>

        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Button to="/report" variant="primaryDark" size="lg" className="font-bold">
            Report an Issue
            <ArrowRight size={19} />
          </Button>

          <Button
            to="/issues"
            variant="outlineDark"
            size="lg"
          >
            <MapPin size={19} />
            Explore Issues
          </Button>
        </div>
      </div>
    </section>
  )
}

export default CTA
