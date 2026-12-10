import { User, ShieldCheck, Award, Mail, MapPin } from 'lucide-react'
import PageHeader from '../components/common/PageHeader'
import Card from '../components/common/Card'
import { useAuth } from '../hooks/useAuth'

function Profile() {
  const { user } = useAuth()

  return (
    <div className="mx-auto min-h-full max-w-5xl px-4 py-10 text-civic-text-primary sm:px-6 sm:py-12">
      <PageHeader
        eyebrow="Account"
        title="Your profile"
        description="Your FixForward identity and community participation details."
        theme="citizenDark"
      />

      <Card variant="citizenDark" className="overflow-hidden">
        <div className="grid gap-8 p-6 sm:p-8 md:grid-cols-[minmax(0,1fr)_220px] md:items-center">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-civic-border-strong bg-civic-surface-raised text-civic-emerald">
                <User size={22} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-civic-emerald">Citizen profile</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-civic-text-primary">{user?.name || 'FixForward member'}</h2>
              </div>
            </div>
            <div className="mt-7 grid gap-5 border-t border-civic-border pt-5 sm:grid-cols-2">
              <div>
                <p className="text-xs text-civic-text-muted">Email address</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-medium text-civic-text-secondary">
                  <Mail size={15} className="text-civic-emerald" />{user?.email || '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-civic-text-muted">Neighbourhood</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-medium text-civic-text-secondary">
                  <MapPin size={15} className="text-civic-emerald" />{user?.neighbourhood || 'No neighbourhood set'}
                </p>
              </div>
              <div>
                <p className="text-xs text-civic-text-muted">Account role</p>
                <p className="mt-1 flex items-center gap-2 text-sm font-medium capitalize text-civic-text-secondary">
                  <ShieldCheck size={15} className="text-civic-emerald" />{user?.role || 'citizen'}
                </p>
              </div>
            </div>
          </div>
          <div className="border-t border-civic-border pt-5 md:border-l md:border-t-0 md:pl-7 md:pt-0">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-civic-text-muted">Community impact</p>
            <p className="mt-2 flex items-baseline gap-2 text-4xl font-bold tabular-nums tracking-tight text-civic-lime">
              <Award size={23} />{user?.impactScore ?? 0}
            </p>
            <p className="mt-2 text-xs leading-5 text-civic-text-muted">Your current impact score from your account profile.</p>
          </div>
        </div>
      </Card>
    </div>
  )
}

export default Profile
