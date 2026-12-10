import { ArrowRight, Activity, Camera, MapPin, ShieldCheck, Users } from 'lucide-react'
import Button from '../common/Button'

const REPORT_STEPS = [
  {
    number: '01',
    title: 'Share a local concern',
    description: 'Describe what needs attention and where it is happening.',
    icon: Camera,
  },
  {
    number: '02',
    title: 'Follow visible progress',
    description: 'Check the report as it moves through the civic response process.',
    icon: Activity,
  },
  {
    number: '03',
    title: 'Stay connected',
    description: 'Add context and support reports alongside your neighbours.',
    icon: Users,
  },
]

function Hero() {
  return (
    <section className="relative isolate overflow-hidden border-b border-civic-border bg-civic-bg">
      <div className="pointer-events-none absolute -left-40 -top-40 h-96 w-96 rounded-full bg-emerald-400/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 right-0 h-[34rem] w-[34rem] rounded-full bg-lime-300/10 blur-3xl" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 py-16 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-24">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-civic-border-strong bg-civic-surface px-4 py-2 text-sm font-semibold text-civic-emerald">
            <ShieldCheck size={17} />
            Civic issues, made visible
          </div>

          <h1 className="max-w-3xl text-5xl font-bold leading-[1.08] tracking-tight text-civic-text-primary sm:text-6xl lg:text-7xl">
            Your city.
            <span className="block text-civic-emerald">Your voice.</span>
            <span className="block">Forward together.</span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-relaxed text-civic-text-secondary">
            Report local problems, follow their progress, and help your community
            stay informed—from the first report to the next update.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button to="/report" variant="primaryDark" size="lg">
              Report an issue
              <ArrowRight size={19} />
            </Button>
            <Button to="/issues" variant="outlineDark" size="lg">
              Explore reports
            </Button>
          </div>

          <div className="mt-10 flex flex-wrap gap-x-8 gap-y-4 border-t border-civic-border pt-6">
            <div className="flex items-center gap-2.5">
              <MapPin size={18} className="text-civic-emerald" />
              <span className="text-sm font-medium text-civic-text-secondary">Grounded in your neighbourhood</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Users size={18} className="text-civic-lime" />
              <span className="text-sm font-medium text-civic-text-secondary">Powered by community participation</span>
            </div>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-xl">
          <div className="absolute -inset-3 rounded-[2rem] bg-gradient-to-br from-emerald-400/20 via-transparent to-lime-300/15 blur-xl" />
          <div className="relative overflow-hidden rounded-civic-panel border border-civic-border-strong bg-civic-surface p-5 shadow-civic-raised sm:p-7">
            <div className="flex items-start justify-between gap-4 border-b border-civic-border pb-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-civic-emerald">
                  A clearer civic loop
                </p>
                <h2 className="mt-2 text-xl font-bold text-civic-text-primary sm:text-2xl">
                  From concern to progress
                </h2>
              </div>
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-civic-control bg-emerald-400/10 text-civic-emerald">
                <MapPin size={21} />
              </span>
            </div>

            <ol className="mt-2 divide-y divide-civic-border">
              {REPORT_STEPS.map((step) => {
                const Icon = step.icon
                return (
                  <li key={step.number} className="flex gap-4 py-5">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-civic-control border border-civic-border bg-civic-surface-raised text-civic-emerald">
                      <Icon size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold tracking-wider text-civic-lime">{step.number}</span>
                        <h3 className="text-sm font-semibold text-civic-text-primary">{step.title}</h3>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-civic-text-muted">{step.description}</p>
                    </div>
                  </li>
                )
              })}
            </ol>
            <p className="mt-2 rounded-civic-control border border-civic-border bg-civic-surface-raised px-4 py-3 text-xs leading-relaxed text-civic-text-muted">
              Every report has its own story. Explore the public issue directory for current community reports.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}

export default Hero
