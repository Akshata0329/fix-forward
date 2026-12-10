/**
 * Shared visual token mappings and display helpers for issue categories,
 * priorities, and lifecycle statuses across Citizen and Admin interfaces.
 */

export const ISSUE_CATEGORIES = [
  'Road Damage',
  'Public Lighting',
  'Cleanliness',
  'Water & Drainage',
  'Public Safety',
  'Parks & Trees',
  'Other',
]

export const ISSUE_STATUSES = [
  { value: 'reported', label: 'Reported' },
  { value: 'under_review', label: 'Under Review' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'reopened', label: 'Reopened' },
]

export const ISSUE_PRIORITIES = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
]

export const PRIORITY_STYLES = {
  critical: {
    citizen: 'bg-rose-100 text-rose-800 border-rose-300',
    citizenDark: 'bg-rose-400/10 text-rose-300 border-rose-400/30',
    admin: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  },
  high: {
    citizen: 'bg-red-50 text-red-700 border-red-200',
    citizenDark: 'bg-red-400/10 text-red-300 border-red-400/30',
    admin: 'bg-red-500/15 text-red-300 border-red-500/30',
  },
  medium: {
    citizen: 'bg-amber-50 text-amber-700 border-amber-200',
    citizenDark: 'bg-amber-400/10 text-amber-300 border-amber-400/30',
    admin: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  low: {
    citizen: 'bg-slate-100 text-slate-600 border-slate-200',
    citizenDark: 'bg-slate-400/10 text-slate-300 border-slate-400/25',
    admin: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  },
}

export const STATUS_STYLES = {
  reported: {
    citizen: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    citizenDark: 'bg-emerald-400/10 text-emerald-300 border-emerald-400/30',
    admin: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  under_review: {
    citizen: 'bg-sky-50 text-sky-700 border-sky-200',
    citizenDark: 'bg-sky-400/10 text-sky-300 border-sky-400/30',
    admin: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  assigned: {
    citizen: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    citizenDark: 'bg-indigo-400/10 text-indigo-300 border-indigo-400/30',
    admin: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  in_progress: {
    citizen: 'bg-lime-100 text-lime-800 border-lime-300',
    citizenDark: 'bg-lime-300/10 text-lime-200 border-lime-300/30',
    admin: 'bg-lime-500/15 text-lime-300 border-lime-500/30',
  },
  resolved: {
    citizen: 'bg-teal-50 text-teal-700 border-teal-200',
    citizenDark: 'bg-teal-400/10 text-teal-300 border-teal-400/30',
    admin: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
  },
  reopened: {
    citizen: 'bg-orange-50 text-orange-700 border-orange-200',
    citizenDark: 'bg-orange-400/10 text-orange-300 border-orange-400/30',
    admin: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
  },
}

function normalizeKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
}

export function getStatusLabel(status) {
  const key = normalizeKey(status)
  const found = ISSUE_STATUSES.find((item) => item.value === key)
  return found ? found.label : status || 'Reported'
}

export function getStatusStyle(status, theme = 'citizen') {
  const key = normalizeKey(status)
  return (
    STATUS_STYLES[key]?.[theme] ||
    STATUS_STYLES.reported[theme]
  )
}

export function getPriorityLabel(priority) {
  const key = normalizeKey(priority)
  const found = ISSUE_PRIORITIES.find((item) => item.value === key)
  return found ? found.label : priority || 'Medium'
}

export function getPriorityStyle(priority, theme = 'citizen') {
  const key = normalizeKey(priority)
  return (
    PRIORITY_STYLES[key]?.[theme] ||
    PRIORITY_STYLES.medium[theme]
  )
}
