import mongoose from 'mongoose'
import Issue, {
  ISSUE_CATEGORIES,
  ISSUE_PRIORITIES,
  ISSUE_STATUSES,
} from '../models/Issue.js'
import User from '../models/User.js'
import AdminActivity from '../models/AdminActivity.js'
import ApiError from '../utils/ApiError.js'
import { parseGeoQuery } from '../utils/geo.js'
import { serializeIssue } from './issue.service.js'

function ensureDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(503, 'Database unavailable. Configure MONGODB_URI and ensure MongoDB is connected.')
  }
}

function parseDateFilter(rawDate, label, endOfDay = false) {
  if (!rawDate) return null
  const parsed = new Date(rawDate)
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, `Invalid ${label} date format.`)
  }
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(String(rawDate).trim())) {
    parsed.setUTCHours(23, 59, 59, 999)
  }
  return parsed
}

function refId(value) {
  if (!value) return null
  if (typeof value === 'string') return value
  if (value.id) return String(value.id)
  if (value._id) return String(value._id)
  return String(value)
}

export function serializeActivity(doc) {
  if (!doc) return null
  const plain = typeof doc.toJSON === 'function' ? doc.toJSON() : { ...doc }
  return {
    id: plain.id || plain._id?.toString(),
    action: plain.action,
    summary: plain.summary,
    metadata: plain.metadata || {},
    issue: plain.issue && typeof plain.issue === 'object'
      ? {
          id: refId(plain.issue),
          title: plain.issue.title || 'Issue',
          status: plain.issue.status || '',
        }
      : { id: refId(plain.issue) },
    actor: plain.actor && typeof plain.actor === 'object'
      ? {
          id: refId(plain.actor),
          name: plain.actor.name || 'Administrator',
          role: plain.actor.role || 'admin',
        }
      : { id: refId(plain.actor) },
    createdAt: plain.createdAt,
  }
}

function getResolvedTimestamp(issue) {
  if (Array.isArray(issue.statusHistory)) {
    for (let i = issue.statusHistory.length - 1; i >= 0; i -= 1) {
      if (issue.statusHistory[i]?.status === 'resolved' && issue.statusHistory[i]?.changedAt) {
        return new Date(issue.statusHistory[i].changedAt)
      }
    }
  }
  return issue.updatedAt ? new Date(issue.updatedAt) : null
}

function scoreCommunityImpact({
  totalIssues,
  resolvedIssues,
  reopenedIssues,
  highPriorityUnresolved,
  avgResolutionHours,
}) {
  const total = totalIssues
  if (total === 0) {
    return {
      score: 0,
      hasData: false,
      formula: 'Score combines resolution rate (45 pts), turnaround speed (25 pts), reopened control (15 pts), and high-priority backlog control (15 pts).',
      breakdown: {
        resolutionRateScore: 0,
        resolutionSpeedScore: 0,
        recurringControlScore: 0,
        highPriorityControlScore: 0,
      },
      metrics: {
        totalIssues: 0,
        resolvedIssues: 0,
        resolutionRate: 0,
        avgResolutionHours,
        reopenedIssues: 0,
        highPriorityUnresolved: 0,
      },
    }
  }

  const resolutionRate = resolvedIssues / total
  const resolutionRateScore = Number((resolutionRate * 45).toFixed(1))

  // Speed score: 25 pts at <= 24h, linearly decaying to 0 at >= 336h (14 days); neutral 12.5 if 0 resolved
  let resolutionSpeedScore = 12.5
  if (avgResolutionHours !== null) {
    const normalized = Math.max(0, Math.min(1, 1 - (avgResolutionHours - 24) / (336 - 24)))
    resolutionSpeedScore = Number((normalized * 25).toFixed(1))
  }

  const recurringControlScore = Number(((1 - reopenedIssues / total) * 15).toFixed(1))
  const highPriorityControlScore = Number(
    ((1 - highPriorityUnresolved / total) * 15).toFixed(1),
  )

  const score = Math.round(
    resolutionRateScore +
      resolutionSpeedScore +
      recurringControlScore +
      highPriorityControlScore,
  )

  return {
    score: Math.max(0, Math.min(100, score)),
    hasData: true,
    formula:
      'Normalized 0–100 score: Resolution Rate (45 pts) + Resolution Speed (25 pts, <=24h full) + Recurring/Reopened Control (15 pts) + High-Priority Backlog Control (15 pts). Report volume is never penalized.',
    breakdown: {
      resolutionRateScore,
      resolutionSpeedScore,
      recurringControlScore,
      highPriorityControlScore,
    },
    metrics: {
      totalIssues: total,
      resolvedIssues,
      resolutionRate: Number((resolutionRate * 100).toFixed(1)),
      avgResolutionHours,
      reopenedIssues,
      highPriorityUnresolved,
    },
  }
}

/**
 * Computes a transparent 0-100 score from outcome ratios, never report volume.
 */
export function calculateCommunityImpact(issues = []) {
  const resolved = issues.filter((issue) => issue.status === 'resolved')
  const resolutionDurations = resolved
    .map((issue) => {
      const created = new Date(issue.createdAt)
      const resolvedAt = getResolvedTimestamp(issue)
      if (!resolvedAt || Number.isNaN(created.getTime()) || Number.isNaN(resolvedAt.getTime())) {
        return null
      }
      return Math.max(0, (resolvedAt.getTime() - created.getTime()) / (1000 * 60 * 60))
    })
    .filter((hours) => hours !== null)
  const avgResolutionHours = resolutionDurations.length > 0
    ? Number((resolutionDurations.reduce((sum, hours) => sum + hours, 0) / resolutionDurations.length).toFixed(1))
    : null

  return scoreCommunityImpact({
    totalIssues: issues.length,
    resolvedIssues: resolved.length,
    reopenedIssues: issues.filter((issue) => issue.status === 'reopened').length,
    highPriorityUnresolved: issues.filter(
      (issue) => ['high', 'critical'].includes(issue.priority) && issue.status !== 'resolved',
    ).length,
    avgResolutionHours,
  })
}

function mapFacetCounts(rows, values, field) {
  const counts = Object.fromEntries(values.map((value) => [value, 0]))
  for (const row of rows || []) {
    if (row._id in counts) counts[row._id] = row.count
  }
  return Object.entries(counts).map(([value, count]) => ({ [field]: value, count }))
}

export const defaultAdminRepository = {
  async aggregateOverview() {
    ensureDatabaseConnected()
    const [summary] = await Issue.aggregate([
    {
      $addFields: {
        _resolvedTransition: {
          $arrayElemAt: [
            {
              $filter: {
                input: '$statusHistory',
                as: 'entry',
                cond: { $eq: ['$$entry.status', 'resolved'] },
              },
            },
            -1,
          ],
        },
      },
    },
    { $addFields: { _resolvedAt: { $ifNull: ['$_resolvedTransition.changedAt', '$updatedAt'] } } },
    {
      $group: {
        _id: null,
        totalIssues: { $sum: 1 },
        resolvedIssues: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
        reopenedIssues: { $sum: { $cond: [{ $eq: ['$status', 'reopened'] }, 1, 0] } },
        unresolved: { $sum: { $cond: [{ $ne: ['$status', 'resolved'] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
        reported: { $sum: { $cond: [{ $eq: ['$status', 'reported'] }, 1, 0] } },
        under_review: { $sum: { $cond: [{ $eq: ['$status', 'under_review'] }, 1, 0] } },
        assigned: { $sum: { $cond: [{ $eq: ['$status', 'assigned'] }, 1, 0] } },
        resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
        reopened: { $sum: { $cond: [{ $eq: ['$status', 'reopened'] }, 1, 0] } },
        highPriorityUnresolved: {
          $sum: {
            $cond: [
              { $and: [{ $in: ['$priority', ['high', 'critical']] }, { $ne: ['$status', 'resolved'] }] },
              1,
              0,
            ],
          },
        },
        avgResolutionHours: {
          $avg: {
            $cond: [
              { $eq: ['$status', 'resolved'] },
              { $max: [0, { $divide: [{ $subtract: ['$_resolvedAt', '$createdAt'] }, 3600000] }] },
              null,
            ],
          },
        },
      },
    },
    ])
    return summary || {
    totalIssues: 0,
    resolvedIssues: 0,
    reopenedIssues: 0,
    unresolved: 0,
    inProgress: 0,
    reported: 0,
    under_review: 0,
    assigned: 0,
    resolved: 0,
    reopened: 0,
    highPriorityUnresolved: 0,
    avgResolutionHours: null,
    }
  },

  async findRecentIssues(limit = 5) {
    ensureDatabaseConnected()
    return Issue.find({})
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('reportedBy', 'name role neighbourhood')
      .populate('assignedTo', 'name role')
      .exec()
  },

  async aggregateAnalytics({ startDate = null, endDate = null } = {}) {
    ensureDatabaseConnected()
    const match = {}
    if (startDate || endDate) {
      match.createdAt = {}
      if (startDate) match.createdAt.$gte = startDate
      if (endDate) match.createdAt.$lte = endDate
    }

    const [facets] = await Issue.aggregate([
      { $match: match },
      {
        $addFields: {
          _resolvedTransition: {
            $arrayElemAt: [
              {
                $filter: {
                  input: '$statusHistory',
                  as: 'entry',
                  cond: { $eq: ['$$entry.status', 'resolved'] },
                },
              },
              -1,
            ],
          },
        },
      },
      { $addFields: { _resolvedAt: { $ifNull: ['$_resolvedTransition.changedAt', '$updatedAt'] } } },
      {
        $facet: {
          byCategory: [
            { $group: { _id: '$category', count: { $sum: 1 } } },
            { $sort: { _id: 1 } },
          ],
          byStatus: [
            { $group: { _id: '$status', count: { $sum: 1 } } },
            { $sort: { _id: 1 } },
          ],
          byPriority: [
            { $group: { _id: '$priority', count: { $sum: 1 } } },
            { $sort: { _id: 1 } },
          ],
          monthlyTrends: [
            {
              $group: {
                _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: 'UTC' } },
                reported: { $sum: 1 },
                resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
              },
            },
            { $sort: { _id: 1 } },
          ],
          summary: [
            {
              $group: {
                _id: null,
                totalIssues: { $sum: 1 },
                resolvedIssues: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
                reopenedIssues: { $sum: { $cond: [{ $eq: ['$status', 'reopened'] }, 1, 0] } },
                highPriorityUnresolved: {
                  $sum: {
                    $cond: [
                      { $and: [{ $in: ['$priority', ['high', 'critical']] }, { $ne: ['$status', 'resolved'] }] },
                      1,
                      0,
                    ],
                  },
                },
                avgResolutionHours: {
                  $avg: {
                    $cond: [
                      { $eq: ['$status', 'resolved'] },
                      { $max: [0, { $divide: [{ $subtract: ['$_resolvedAt', '$createdAt'] }, 3600000] }] },
                      null,
                    ],
                  },
                },
              },
            },
          ],
          neighbourhoodDistribution: [
            {
              $lookup: {
                from: User.collection.name,
                localField: 'reportedBy',
                foreignField: '_id',
                as: '_reporter',
              },
            },
            {
              $addFields: {
                _reporterNeighbourhood: {
                  $trim: { input: { $ifNull: [{ $arrayElemAt: ['$_reporter.neighbourhood', 0] }, ''] } },
                },
                _addressParts: { $split: [{ $ifNull: ['$address', ''] }, ','] },
              },
            },
            {
              $addFields: {
                neighbourhood: {
                  $cond: [
                    { $ne: ['$_reporterNeighbourhood', ''] },
                    '$_reporterNeighbourhood',
                    {
                      $cond: [
                        { $gt: [{ $size: '$_addressParts' }, 1] },
                        { $trim: { input: { $arrayElemAt: ['$_addressParts', -1] } } },
                        {
                          $cond: [
                            { $ne: [{ $trim: { input: { $ifNull: ['$address', ''] } } }, ''] },
                            { $trim: { input: { $ifNull: ['$address', ''] } } },
                            'Unspecified',
                          ],
                        },
                      ],
                    },
                  ],
                },
              },
            },
            {
              $group: {
                _id: '$neighbourhood',
                total: { $sum: 1 },
                resolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 1, 0] } },
                unresolved: { $sum: { $cond: [{ $eq: ['$status', 'resolved'] }, 0, 1] } },
                highPriorityUnresolved: {
                  $sum: {
                    $cond: [
                      { $and: [{ $in: ['$priority', ['high', 'critical']] }, { $ne: ['$status', 'resolved'] }] },
                      1,
                      0,
                    ],
                  },
                },
                avgResolutionHours: {
                  $avg: {
                    $cond: [
                      { $eq: ['$status', 'resolved'] },
                      { $max: [0, { $divide: [{ $subtract: ['$_resolvedAt', '$createdAt'] }, 3600000] }] },
                      null,
                    ],
                  },
                },
              },
            },
            { $sort: { total: -1, _id: 1 } },
            { $limit: 12 },
          ],
        },
      },
    ])

    return facets || {
      byCategory: [],
      byStatus: [],
      byPriority: [],
      monthlyTrends: [],
      summary: [],
      neighbourhoodDistribution: [],
    }
  },

  async findMapIssues({ category, status, priority, geo } = {}) {
    ensureDatabaseConnected()
    const baseQuery = {}
    if (category && category !== 'All') baseQuery.category = category
    if (status && status !== 'All') baseQuery.status = status
    if (priority && priority !== 'All') baseQuery.priority = priority

    const withCoordsQuery = {
      ...baseQuery,
      'location.coordinates.0': { $exists: true },
    }
    if (geo) {
      withCoordsQuery.location = {
        $geoWithin: {
          $centerSphere: [[geo.lng, geo.lat], geo.radians],
        },
      }
    }

    const withoutCoordsQuery = {
      ...baseQuery,
      $or: [{ location: { $exists: false } }, { location: null }, { 'location.coordinates': { $size: 0 } }],
    }

    const [items, totalWithCoordinates, withoutCoordinatesCount] = await Promise.all([
      Issue.find(withCoordsQuery)
        .sort({ createdAt: -1 })
        .limit(500)
        .populate('reportedBy', 'name role neighbourhood')
        .populate('assignedTo', 'name role')
        .exec(),
      Issue.countDocuments(withCoordsQuery),
      Issue.countDocuments(withoutCoordsQuery),
    ])

    return { items, totalWithCoordinates, withoutCoordinatesCount }
  },

  async findActivities({ page = 1, limit = 15 } = {}) {
    ensureDatabaseConnected()
    const skip = (page - 1) * limit
    const [items, total] = await Promise.all([
      AdminActivity.find({})
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('issue', 'title status')
        .populate('actor', 'name role')
        .exec(),
      AdminActivity.countDocuments({}),
    ])
    return { items, total }
  },

  async recordActivity(entry) {
    ensureDatabaseConnected()
    return AdminActivity.create(entry)
  },
}

/**
 * Creates the Admin analytics, overview, map, and activity service.
 */
export function createAdminService({ adminRepo = defaultAdminRepository } = {}) {
  return {
    async getOverview() {
      const [summary, recentIssues, activityRes] = await Promise.all([
        adminRepo.aggregateOverview(),
        adminRepo.findRecentIssues(5),
        adminRepo.findActivities({ page: 1, limit: 10 }),
      ])

      const countsByStatus = Object.fromEntries(ISSUE_STATUSES.map((status) => [status, summary[status] || 0]))

      return {
        kpis: {
          totalReported: summary.totalIssues,
          unresolved: summary.unresolved,
          inProgress: summary.inProgress,
          resolved: summary.resolvedIssues,
          highPriorityOpen: summary.highPriorityUnresolved,
        },
        countsByStatus,
        recentReports: recentIssues.map((item) => serializeIssue(item)),
        recentActivity: activityRes.items.map(serializeActivity),
        communityImpact: scoreCommunityImpact({
          totalIssues: summary.totalIssues,
          resolvedIssues: summary.resolvedIssues,
          reopenedIssues: summary.reopenedIssues,
          highPriorityUnresolved: summary.highPriorityUnresolved,
          avgResolutionHours: summary.avgResolutionHours ?? null,
        }),
      }
    },

    async getAnalytics({ startDate, endDate } = {}) {
      const parsedStart = parseDateFilter(startDate, 'startDate', false)
      const parsedEnd = parseDateFilter(endDate, 'endDate', true)

      if (parsedStart && parsedEnd && parsedStart > parsedEnd) {
        throw new ApiError(400, 'startDate must be before or equal to endDate.')
      }

      const facets = await adminRepo.aggregateAnalytics({
        startDate: parsedStart,
        endDate: parsedEnd,
      })

      const summary = facets.summary[0] || {
        totalIssues: 0,
        resolvedIssues: 0,
        reopenedIssues: 0,
        highPriorityUnresolved: 0,
        avgResolutionHours: null,
      }
      const communityImpact = scoreCommunityImpact({
        ...summary,
        avgResolutionHours: summary.avgResolutionHours === null
          ? null
          : Number(summary.avgResolutionHours.toFixed(1)),
      })

      return {
        dateRange: {
          startDate: parsedStart ? parsedStart.toISOString() : null,
          endDate: parsedEnd ? parsedEnd.toISOString() : null,
        },
        summary: {
          totalIssues: communityImpact.metrics.totalIssues,
          resolvedIssues: communityImpact.metrics.resolvedIssues,
          resolutionRate: communityImpact.metrics.resolutionRate,
          avgResolutionHours: communityImpact.metrics.avgResolutionHours,
        },
        communityImpact,
        byCategory: mapFacetCounts(facets.byCategory, ISSUE_CATEGORIES, 'category'),
        byStatus: mapFacetCounts(facets.byStatus, ISSUE_STATUSES, 'status'),
        byPriority: mapFacetCounts(facets.byPriority, ISSUE_PRIORITIES, 'priority'),
        monthlyTrends: facets.monthlyTrends.map((row) => ({
          month: row._id,
          label: new Date(`${row._id}-01T00:00:00.000Z`).toLocaleString('en-US', {
            month: 'short',
            year: 'numeric',
            timeZone: 'UTC',
          }),
          reported: row.reported,
          resolved: row.resolved,
        })),
        neighbourhoodDistribution: facets.neighbourhoodDistribution.map((row) => ({
          neighbourhood: row._id,
          total: row.total,
          resolved: row.resolved,
          unresolved: row.unresolved,
          highPriorityUnresolved: row.highPriorityUnresolved,
          resolutionRate: row.total > 0 ? Number((row.resolved / row.total * 100).toFixed(1)) : 0,
          avgResolutionHours: row.avgResolutionHours === null
            ? null
            : Number(row.avgResolutionHours.toFixed(1)),
        })),
      }
    },

    async getActivity({ page = 1, limit = 15 } = {}) {
      const safePage = Math.max(1, Number.parseInt(page, 10) || 1)
      const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 15))
      const { items, total } = await adminRepo.findActivities({ page: safePage, limit: safeLimit })

      return {
        activities: items.map(serializeActivity),
        pagination: {
          page: safePage,
          limit: safeLimit,
          total,
          totalPages: Math.max(1, Math.ceil(total / safeLimit)),
        },
      }
    },

    async getMapIssues(query = {}) {
      if (query.category && query.category !== 'All' && !ISSUE_CATEGORIES.includes(query.category)) {
        throw new ApiError(400, 'Invalid category filter.')
      }
      if (query.status && query.status !== 'All' && !ISSUE_STATUSES.includes(query.status)) {
        throw new ApiError(400, 'Invalid status filter.')
      }
      if (query.priority && query.priority !== 'All' && !ISSUE_PRIORITIES.includes(query.priority)) {
        throw new ApiError(400, 'Invalid priority filter.')
      }
      const geo = parseGeoQuery({
        lat: query.lat,
        lng: query.lng,
        radiusKm: query.radiusKm,
      })

      const { items, totalWithCoordinates, withoutCoordinatesCount } = await adminRepo.findMapIssues({
        category: query.category || 'All',
        status: query.status || 'All',
        priority: query.priority || 'All',
        geo,
      })

      return {
        issues: items.map((item) => serializeIssue(item)),
        totalWithCoordinates,
        returned: items.length,
        withoutCoordinatesCount,
      }
    },

    async recordActivity(entry) {
      return adminRepo.recordActivity(entry)
    },
  }
}

export const adminService = createAdminService()
