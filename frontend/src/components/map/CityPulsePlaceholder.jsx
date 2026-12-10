import { Map, Layers, Flame } from 'lucide-react'
import Card from '../common/Card'
import Badge from '../common/Badge'

/**
 * Container placeholder for the Phase 4 Leaflet + OpenStreetMap City Pulse view.
 */
function CityPulsePlaceholder() {
  return (
    <Card variant="citizenDark" className="p-6 md:p-10">
      <div className="mx-auto flex max-w-xl flex-col items-center py-8 text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-civic-border-strong bg-civic-surface-raised text-civic-emerald">
          <Map size={32} />
        </div>

        <Badge variant="darkLime" className="mb-3">
          City Pulse
        </Badge>

        <h3 className="text-2xl font-bold text-civic-text-primary">
          City Pulse map preview
        </h3>

        <p className="mt-3 text-sm leading-relaxed text-civic-text-secondary">
          Explore public issue reports by category, status, and priority. This preview does not represent
          live socket updates or a neighbourhood heatmap.
        </p>

        <div className="mt-7 grid w-full gap-3 text-left sm:grid-cols-2">
          <div className="flex items-start gap-3 rounded-xl border border-civic-border bg-civic-surface-alt p-4">
            <Layers size={18} className="mt-0.5 shrink-0 text-civic-emerald" />
            <div>
              <p className="text-sm font-semibold text-civic-text-primary">Clustered pins</p>
              <p className="mt-0.5 text-xs text-civic-text-muted">Group nearby reports and filter by issue details.</p>
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-xl border border-civic-border bg-civic-surface-alt p-4">
            <Flame size={18} className="mt-0.5 shrink-0 text-civic-lime" />
            <div>
              <p className="text-sm font-semibold text-civic-text-primary">Public issue feed</p>
              <p className="mt-0.5 text-xs text-civic-text-muted">Report markers come from the public issues API.</p>
            </div>
          </div>
        </div>
      </div>
    </Card>
  )
}

export default CityPulsePlaceholder
