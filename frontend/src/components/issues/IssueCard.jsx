import { MapPin, ThumbsUp, Calendar } from 'lucide-react'
import { Link } from 'react-router-dom'
import Badge from '../common/Badge'
import {
  getPriorityLabel,
  getPriorityStyle,
  getStatusLabel,
  getStatusStyle,
} from '../../utils/issueMeta'

/**
 * Reusable issue card shared across landing previews, Explore Issues, and Dashboard.
 */
function IssueCard({ issue, isPreview = false }) {
  const priorityClass = getPriorityStyle(issue.priority, 'citizenDark')
  const statusClass = getStatusStyle(issue.status, 'citizenDark')
  const priorityLabel = getPriorityLabel(issue.priority)
  const statusLabel = getStatusLabel(issue.status)
  const locationText = issue.address || issue.location || 'Location unspecified'
  const hasCoordinates = Array.isArray(issue.location?.coordinates) && issue.location.coordinates.length === 2
  const supportCount = issue.supportCount ?? issue.supporters ?? 0
  const coverImage = Array.isArray(issue.images) && issue.images[0]?.url ? issue.images[0].url : null

  return (
    <Link
      to={`/issues/${issue.id}`}
      className="group flex flex-col overflow-hidden rounded-civic-card border border-civic-border bg-civic-surface shadow-civic-card transition-all duration-300 hover:-translate-y-1 hover:border-civic-border-strong hover:shadow-civic-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
    >
      {/* Card Header */}
      <div className="relative flex h-36 items-center justify-center overflow-hidden bg-civic-surface-raised">
        {isPreview && (
          <span className="absolute left-3 top-3 z-10 rounded-full border border-civic-border-strong bg-civic-surface/95 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-civic-text-secondary">
            Preview Sample
          </span>
        )}
        {typeof issue.distanceKm === 'number' && (
          <span className="absolute right-3 top-3 z-10 rounded-full bg-civic-emerald px-2.5 py-0.5 text-[11px] font-semibold text-civic-on-accent shadow-xs">
            {issue.distanceKm} km away
          </span>
        )}
        {coverImage ? (
          <img
            src={coverImage}
            alt={issue.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="rounded-full border border-civic-border bg-civic-surface p-5 shadow-civic-card transition-transform group-hover:scale-105">
            <MapPin size={28} className="text-civic-emerald" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Badge variant="darkNeutral">{issue.category}</Badge>
          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${priorityClass}`}>
            {priorityLabel} Priority
          </span>
        </div>

        <h3 className="line-clamp-2 text-lg font-bold text-civic-text-primary transition-colors group-hover:text-civic-emerald">
          {issue.title}
        </h3>

        <p className="mt-2.5 line-clamp-3 flex-1 text-sm leading-relaxed text-civic-text-secondary">
          {issue.description}
        </p>

        <div className="mt-5 flex items-center justify-between gap-2 text-xs text-civic-text-muted">
          <span className="inline-flex items-center gap-1.5 truncate">
            <MapPin size={15} className="shrink-0 text-civic-emerald" />
            <span className="truncate">{locationText}</span>
            {hasCoordinates && (
              <span className="rounded border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-0.5 text-[10px] font-semibold text-civic-emerald">
                Pinned
              </span>
            )}
          </span>
          {issue.createdAt && (
            <span className="inline-flex shrink-0 items-center gap-1 text-civic-text-muted">
              <Calendar size={13} />
              {new Date(issue.createdAt).toLocaleDateString()}
            </span>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-civic-border pt-4">
          <div className="flex items-center gap-2 text-sm font-medium text-civic-text-secondary">
            <ThumbsUp size={16} className="text-civic-emerald" />
            <span>{supportCount} supporters</span>
          </div>

          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusClass}`}>
            {statusLabel}
          </span>
        </div>
      </div>
    </Link>
  )
}

export default IssueCard
