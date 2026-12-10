import { Camera, MapPin, CheckCircle, ArrowRight } from 'lucide-react'
import Card from '../common/Card'

function HowItWorks() {
  const steps = [
    {
      number: '01',
      title: 'Spot an Issue',
      description:
        'Notice something wrong in your neighbourhood? Capture a photo and tell us what needs fixing.',
      icon: Camera,
      color: 'bg-sky-400/10 text-sky-300 border-sky-400/20',
    },
    {
      number: '02',
      title: 'Report & Connect',
      description:
        'Share the location, submit your report and let your community support the issue.',
      icon: MapPin,
      color: 'bg-emerald-400/10 text-civic-emerald border-emerald-400/20',
    },
    {
      number: '03',
      title: 'Track the Change',
      description:
        'Follow updates as administrators work on the issue and move it towards resolution.',
      icon: CheckCircle,
      color: 'bg-lime-300/10 text-civic-lime border-lime-300/20',
    },
  ]

  return (
    <section className="bg-civic-bg py-20" id="about">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mx-auto mb-14 max-w-2xl text-center">
          <span className="text-sm font-semibold uppercase tracking-wider text-civic-emerald">
            Simple Process
          </span>

          <h2 className="mt-3 text-4xl font-bold tracking-tight text-civic-text-primary">
            From Problem to Progress
          </h2>

          <p className="mt-4 text-lg text-civic-text-secondary">
            Making your neighbourhood better doesn&apos;t have
            to be complicated. Three simple steps can make
            a real difference.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = step.icon

            return (
              <Card
                key={step.number}
                variant="citizenDarkInteractive"
                className="relative p-7 sm:p-8"
              >
                <div className="mb-6 flex items-center justify-between">
                  <div className={`flex h-14 w-14 items-center justify-center rounded-xl border ${step.color}`}>
                    <Icon size={28} />
                  </div>

                  <span className="text-4xl font-bold text-civic-surface-overlay">
                    {step.number}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-civic-text-primary">
                  {step.title}
                </h3>

                <p className="mt-3 leading-relaxed text-civic-text-secondary">
                  {step.description}
                </p>

                {index !== steps.length - 1 && (
                  <div className="absolute -right-4 top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-civic-border-strong bg-civic-surface-raised text-civic-emerald shadow-civic-card md:flex">
                    <ArrowRight size={20} />
                  </div>
                )}
              </Card>
            )
          })}
        </div>

        <div className="mt-12 text-center">
          <p className="font-medium text-civic-text-secondary">
            Small actions. Meaningful change. Better communities.
          </p>
        </div>
      </div>
    </section>
  )
}

export default HowItWorks
