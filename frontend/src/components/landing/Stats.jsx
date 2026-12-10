import { BookOpen, CheckCircle, FileText, ThumbsUp } from 'lucide-react'
import Card from '../common/Card'

function Stats() {
  const capabilities = [
    {
      title: 'Report local issues',
      description: 'Share a clear description, location, and supporting photos.',
      icon: FileText,
      color: 'text-sky-300 bg-sky-400/10',
    },
    {
      title: 'Follow progress',
      description: 'See status changes and updates as a report moves forward.',
      icon: CheckCircle,
      color: 'text-civic-emerald bg-emerald-400/10',
    },
    {
      title: 'Support neighbours',
      description: 'Add community support and useful local context to reports.',
      icon: ThumbsUp,
      color: 'text-civic-lime bg-lime-300/10',
    },
    {
      title: 'Find civic guidance',
      description: 'Ask the Civic Assistant questions grounded in its sources.',
      icon: BookOpen,
      color: 'text-teal-300 bg-teal-400/10',
    },
  ]

  return (
    <section className="border-y border-civic-border bg-civic-surface py-16">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mb-12 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-civic-text-primary">
            A clearer way to take part
          </h2>

          <p className="mt-3 text-civic-text-secondary">
            Practical tools help residents follow civic issues without overstating impact with unverified counts.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map((capability) => {
            const Icon = capability.icon

            return (
              <Card key={capability.title} variant="citizenDark" className="p-5 transition hover:border-civic-border-strong sm:p-6">
                <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${capability.color}`}>
                  <Icon size={24} />
                </div>

                <h3 className="mt-5 font-semibold text-civic-text-primary">
                  {capability.title}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-civic-text-muted">
                  {capability.description}
                </p>
              </Card>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default Stats
