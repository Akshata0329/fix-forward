import { Search, SlidersHorizontal, RotateCcw, LocateFixed, X } from 'lucide-react'
import { ISSUE_CATEGORIES, ISSUE_STATUSES } from '../../utils/issueMeta'
import Input from '../common/Input'
import Select from '../common/Select'

const RADIUS_OPTIONS = [1, 3, 5, 10, 25]

/**
 * Controlled filter bar for Explore Issues directory with category, status, and nearby filtering.
 */
function IssueFilterBar({
  search,
  onSearchChange,
  category,
  onCategoryChange,
  status,
  onStatusChange,
  nearbyCoords,
  radiusKm,
  onRadiusChange,
  onRequestNearby,
  onClearNearby,
  locating,
  onReset,
}) {
  const hasFilters = Boolean(search) || category !== 'All' || status !== 'All' || Boolean(nearbyCoords)

  return (
    <div className="space-y-4 rounded-civic-card border border-civic-border bg-civic-surface p-4 shadow-civic-card sm:p-5">
      <div className="flex flex-col items-stretch justify-between gap-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-civic-text-muted" />
          <Input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search issues by title, description, or address..."
            className="pl-10 pr-4"
            aria-label="Search issues by title, description, or address"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-civic-text-muted">
            <SlidersHorizontal size={15} />
            Filters
          </div>

          <Select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => onCategoryChange(e.target.value)}
          >
            <option value="All">All Categories</option>
            {ISSUE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => onStatusChange(e.target.value)}
          >
            <option value="All">All Statuses</option>
            {ISSUE_STATUSES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </Select>

          {hasFilters && onReset && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-civic-control border border-civic-border-strong px-3 py-2 text-xs font-semibold text-civic-text-secondary transition hover:bg-civic-surface-raised hover:text-civic-emerald focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <RotateCcw size={14} />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Location / Nearby Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-civic-border pt-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onRequestNearby}
            disabled={locating}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-civic-control border border-civic-border-strong bg-civic-surface-raised px-3.5 py-2 text-xs font-semibold text-civic-emerald transition hover:bg-civic-surface-overlay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LocateFixed size={14} />
            {locating ? 'Locating...' : 'Find Nearby Issues'}
          </button>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-civic-text-secondary">
            Radius:
            <Select
              aria-label="Nearby search radius"
              value={radiusKm}
              onChange={(e) => onRadiusChange(Number(e.target.value))}
              className="w-auto px-2.5 py-1.5 text-xs"
            >
              {RADIUS_OPTIONS.map((km) => (
                <option key={km} value={km}>{km} km</option>
              ))}
            </Select>
          </label>
        </div>

        {nearbyCoords && (
          <div className="inline-flex items-center gap-2 rounded-full border border-lime-300/30 bg-lime-300/10 px-3 py-1 text-xs font-semibold text-civic-lime">
            <span>
              Within {radiusKm} km of ({nearbyCoords.lat.toFixed(3)}, {nearbyCoords.lng.toFixed(3)})
            </span>
            <button
              type="button"
              onClick={onClearNearby}
              aria-label="Clear nearby location filter"
              className="cursor-pointer rounded-full p-0.5 text-civic-lime hover:text-state-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
            >
              <X size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

export default IssueFilterBar
