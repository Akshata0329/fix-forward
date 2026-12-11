import mongoose from 'mongoose'
import Issue, { ISSUE_STATUSES } from '../models/Issue.js'
import Comment from '../models/Comment.js'
import User from '../models/User.js'
import AdminActivity from '../models/AdminActivity.js'
import ApiError from '../utils/ApiError.js'
import { haversineDistanceKm, parseGeoQuery } from '../utils/geo.js'
import { mediaService } from './media.service.js'
import { defaultIssueEmbeddingRepository } from './ai/issueEmbedding.repository.js'
import { resolutionEvidenceAnalyzer as defaultResolutionEvidenceAnalyzer } from './ai/resolutionEvidence.service.js'

function ensureDatabaseConnected() {
  if (mongoose.connection.readyState !== 1) {
    throw new ApiError(503, 'Database unavailable. Configure MONGODB_URI and ensure MongoDB is connected.')
  }
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function refId(value) {
  if (!value) return null
  if (typeof value === 'string') return value
  if (value._id) return String(value._id)
  if (typeof value.toHexString === 'function') return value.toHexString()
  if (typeof value.id === 'string') return value.id
  return String(value)
}

function serializeUserSummary(user) {
  if (!user) return null
  if (typeof user === 'string') return { id: user }
  const id = refId(user)
  if (!user.name && !user.email) {
    return { id }
  }
  return {
    id,
    name: user.name,
    role: user.role,
    ...(user.neighbourhood ? { neighbourhood: user.neighbourhood } : {}),
  }
}

function serializeResolutionEvidence(entry, includeAiAssessment = false) {
  const plain = typeof entry.toJSON === 'function' ? entry.toJSON() : { ...entry }
  return {
    id: plain.id || plain._id?.toString(),
    images: Array.isArray(plain.images) ? plain.images : [],
    url: plain.url || '',
    publicId: plain.publicId || '',
    note: plain.note || '',
    uploadedBy: serializeUserSummary(plain.uploadedBy),
    uploadedAt: plain.uploadedAt,
    reviewStatus: plain.reviewStatus || 'pending',
    reviewedBy: serializeUserSummary(plain.reviewedBy),
    reviewedAt: plain.reviewedAt || null,
    reviewNote: plain.reviewNote || '',
    ...(includeAiAssessment
      ? {
          aiAssessment: plain.aiAssessment
            ? {
                outcome: plain.aiAssessment.outcome,
                confidence: plain.aiAssessment.confidence,
                reasoning: plain.aiAssessment.reasoning,
                addressedAspects: plain.aiAssessment.addressedAspects || [],
                missingOrContradictoryEvidence: plain.aiAssessment.missingOrContradictoryEvidence || [],
                limitations: plain.aiAssessment.limitations || [],
                imageAnalysisPerformed: Boolean(plain.aiAssessment.imageAnalysisPerformed),
                analyzedBy: serializeUserSummary(plain.aiAssessment.analyzedBy),
                analyzedAt: plain.aiAssessment.analyzedAt,
              }
            : null,
        }
      : {}),
  }
}

export function serializeIssue(
  issueDoc,
  currentUserId = null,
  { includeResolutionEvidence = false, includeAiAssessment = false } = {},
) {
  if (!issueDoc) return null
  const plain = typeof issueDoc.toJSON === 'function' ? issueDoc.toJSON() : { ...issueDoc }
  const id = plain.id || plain._id?.toString()
  const supporterIds = Array.isArray(plain.supporters) ? plain.supporters.map(refId).filter(Boolean) : []
  const hasSupported = Boolean(currentUserId && supporterIds.includes(String(currentUserId)))
  const canViewResolutionEvidence = includeResolutionEvidence ||
    Boolean(currentUserId && refId(plain.reportedBy) === String(currentUserId))

  return {
    id,
    title: plain.title,
    description: plain.description,
    category: plain.category,
    address: plain.address,
    location: plain.location || null,
    images: Array.isArray(plain.images) ? plain.images : [],
    reportedBy: serializeUserSummary(plain.reportedBy),
    status: plain.status,
    priority: plain.priority,
    assignedTo: serializeUserSummary(plain.assignedTo),
    department: plain.department || '',
    supportCount: supporterIds.length,
    hasSupported,
    statusHistory: Array.isArray(plain.statusHistory)
      ? plain.statusHistory.map((entry) => ({
          status: entry.status,
          note: entry.note || '',
          changedAt: entry.changedAt,
          changedBy: serializeUserSummary(entry.changedBy),
        }))
      : [],
    resolutionEvidence: canViewResolutionEvidence && Array.isArray(plain.resolutionEvidence)
      ? plain.resolutionEvidence.map((entry) => serializeResolutionEvidence(entry, includeAiAssessment))
      : [],
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  }
}

export function serializeComment(commentDoc) {
  if (!commentDoc) return null
  const plain = typeof commentDoc.toJSON === 'function' ? commentDoc.toJSON() : { ...commentDoc }
  return {
    id: plain.id || plain._id?.toString(),
    issue: refId(plain.issue),
    author: serializeUserSummary(plain.author),
    body: plain.body,
    isOfficialNote: Boolean(plain.isOfficialNote),
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  }
}

export const defaultIssueRepository = {
  async create(data) {
    ensureDatabaseConnected()
    const created = await Issue.create(data)
    return Issue.findById(created._id)
      .populate('reportedBy', 'name role neighbourhood')
      .populate('assignedTo', 'name role')
      .populate('statusHistory.changedBy', 'name role')
      .exec()
  },

  async findById(id) {
    ensureDatabaseConnected()
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ApiError(400, 'Invalid issue ID format.')
    }
    return Issue.findById(id)
      .populate('reportedBy', 'name role neighbourhood')
      .populate('assignedTo', 'name role')
      .populate('statusHistory.changedBy', 'name role')
      .populate('resolutionEvidence.uploadedBy', 'name role')
      .populate('resolutionEvidence.reviewedBy', 'name role')
      .populate('resolutionEvidence.aiAssessment.analyzedBy', 'name role')
      .exec()
  },

  async findMany({ filters = {}, page = 1, limit = 12, sort = 'newest' }) {
    ensureDatabaseConnected()
    const query = {}

    if (filters.category && filters.category !== 'All') {
      query.category = filters.category
    }
    if (filters.status && filters.status !== 'All') {
      query.status = filters.status
    }
    if (filters.priority && filters.priority !== 'All') {
      query.priority = filters.priority
    }
    if (filters.reportedBy) {
      query.reportedBy = filters.reportedBy
    }
    if (filters.supportedBy) {
      query.supporters = filters.supportedBy
    }
    if (filters.assignedTo) {
      query.assignedTo = filters.assignedTo
    }
    if (filters.search) {
      const rx = new RegExp(escapeRegex(filters.search.trim()), 'i')
      query.$or = [{ title: rx }, { description: rx }, { address: rx }, { category: rx }]
    }
    if (filters.geo) {
      query.location = {
        $geoWithin: {
          $centerSphere: [[filters.geo.lng, filters.geo.lat], filters.geo.radians],
        },
      }
    }

    const skip = (page - 1) * limit
    const sortSpec = sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 }

    const [items, total] = await Promise.all([
      Issue.find(query)
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .populate('reportedBy', 'name role neighbourhood')
        .populate('assignedTo', 'name role')
        .exec(),
      Issue.countDocuments(query),
    ])

    return { items, total }
  },

  async countByStatus() {
    ensureDatabaseConnected()
    const rows = await Issue.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ])
    const counts = Object.fromEntries(ISSUE_STATUSES.map((s) => [s, 0]))
    for (const row of rows) {
      if (row._id in counts) counts[row._id] = row.count
    }
    return counts
  },

  async save(issueDoc) {
    ensureDatabaseConnected()
    await issueDoc.save()
    return Issue.findById(issueDoc._id)
      .populate('reportedBy', 'name role neighbourhood')
      .populate('assignedTo', 'name role')
      .populate('statusHistory.changedBy', 'name role')
      .populate('resolutionEvidence.uploadedBy', 'name role')
      .populate('resolutionEvidence.reviewedBy', 'name role')
      .populate('resolutionEvidence.aiAssessment.analyzedBy', 'name role')
      .exec()
  },

  async reviewResolutionEvidence({
    issueId,
    evidenceId,
    decision,
    note,
    reviewerId,
    reviewedAt,
    statusHistoryEntry,
  }) {
    ensureDatabaseConnected()
    const update = {
      $set: {
        'resolutionEvidence.$.reviewStatus': decision,
        'resolutionEvidence.$.reviewedBy': reviewerId,
        'resolutionEvidence.$.reviewedAt': reviewedAt,
        'resolutionEvidence.$.reviewNote': note,
      },
    }
    if (decision === 'approved') {
      update.$set.status = 'resolved'
      update.$push = { statusHistory: statusHistoryEntry }
    }
    return Issue.findOneAndUpdate(
      {
        _id: issueId,
        status: { $in: ['in_progress', 'reopened'] },
        resolutionEvidence: {
          $elemMatch: { _id: evidenceId, reviewStatus: 'pending' },
        },
      },
      update,
      { returnDocument: 'after', runValidators: true },
    )
      .populate('reportedBy', 'name role neighbourhood')
      .populate('assignedTo', 'name role')
      .populate('statusHistory.changedBy', 'name role')
      .populate('resolutionEvidence.uploadedBy', 'name role')
      .populate('resolutionEvidence.reviewedBy', 'name role')
      .populate('resolutionEvidence.aiAssessment.analyzedBy', 'name role')
      .exec()
  },

  async saveResolutionAssessment({ issueId, evidenceId, assessment }) {
    ensureDatabaseConnected()
    return Issue.findOneAndUpdate(
      {
        _id: issueId,
        status: { $in: ['in_progress', 'reopened'] },
        resolutionEvidence: {
          $elemMatch: { _id: evidenceId, reviewStatus: 'pending' },
        },
      },
      { $set: { 'resolutionEvidence.$.aiAssessment': assessment } },
      { returnDocument: 'after', runValidators: true },
    )
      .populate('reportedBy', 'name role neighbourhood')
      .populate('assignedTo', 'name role')
      .populate('statusHistory.changedBy', 'name role')
      .populate('resolutionEvidence.uploadedBy', 'name role')
      .populate('resolutionEvidence.reviewedBy', 'name role')
      .populate('resolutionEvidence.aiAssessment.analyzedBy', 'name role')
      .exec()
  },

  async addResolutionEvidenceAtomic({ issueId, reporterId, evidence }) {
    ensureDatabaseConnected()
    return Issue.findOneAndUpdate(
      {
        _id: issueId,
        reportedBy: reporterId,
        status: { $in: ['in_progress', 'reopened'] },
        resolutionEvidence: { $not: { $elemMatch: { reviewStatus: 'pending' } } },
      },
      { $push: { resolutionEvidence: evidence } },
      { returnDocument: 'after', runValidators: true },
    )
      .populate('reportedBy', 'name role neighbourhood')
      .populate('assignedTo', 'name role')
      .populate('statusHistory.changedBy', 'name role')
      .populate('resolutionEvidence.uploadedBy', 'name role')
      .populate('resolutionEvidence.reviewedBy', 'name role')
      .exec()
  },

  async deleteById(id) {
    ensureDatabaseConnected()
    return Issue.findByIdAndDelete(id).exec()
  },

  async addSupporterAtomic(id, userId) {
    ensureDatabaseConnected()
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ApiError(400, 'Invalid issue ID format.')
    }
    return Issue.findOneAndUpdate(
      { _id: id, supporters: { $ne: userId } },
      { $addToSet: { supporters: userId } },
      { returnDocument: 'after' },
    )
      .populate('reportedBy', 'name role neighbourhood')
      .populate('assignedTo', 'name role')
      .populate('statusHistory.changedBy', 'name role')
      .exec()
  },
}

export const defaultCommentRepository = {
  async create(data) {
    ensureDatabaseConnected()
    const created = await Comment.create(data)
    return Comment.findById(created._id).populate('author', 'name role').exec()
  },

  async findByIssueId(issueId) {
    ensureDatabaseConnected()
    return Comment.find({ issue: issueId })
      .sort({ createdAt: 1 })
      .populate('author', 'name role')
      .exec()
  },

  async deleteByIssueId(issueId) {
    ensureDatabaseConnected()
    return Comment.deleteMany({ issue: issueId }).exec()
  },
}

export const defaultAssigneeRepository = {
  async findById(id) {
    ensureDatabaseConnected()
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ApiError(400, 'Invalid assignee user ID format.')
    }
    return User.findById(id).exec()
  },

  async findAdmins() {
    ensureDatabaseConnected()
    return User.find({ role: 'admin', isActive: true }).select('name email role').exec()
  },
}

function normalizePagination(rawPage, rawLimit) {
  const page = Math.max(1, Number.parseInt(rawPage, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(rawLimit, 10) || 12))
  return { page, limit }
}

function normalizeLocation(location) {
  if (!location || !Array.isArray(location.coordinates)) return undefined
  return {
    type: 'Point',
    coordinates: [Number(location.coordinates[0]), Number(location.coordinates[1])],
  }
}

export const ADMIN_STATUS_TRANSITIONS = {
  reported: ['under_review', 'assigned'],
  under_review: ['reported', 'assigned', 'in_progress'],
  assigned: ['under_review', 'in_progress', 'resolved'],
  in_progress: ['assigned', 'resolved', 'reopened'],
  resolved: ['reopened'],
  reopened: ['assigned', 'in_progress', 'resolved'],
}

/**
 * Creates the Issue business service with injectable repositories for isolated testing.
 */
export function createIssueService({
  issueRepo = defaultIssueRepository,
  commentRepo = defaultCommentRepository,
  userRepo = defaultAssigneeRepository,
  mediaDeleter = mediaService.deleteImages,
  embeddingDeleter = async () => {},
  activityRecorder = async () => {},
  resolutionEvidenceAnalyzer = defaultResolutionEvidenceAnalyzer,
} = {}) {
  return {
    async createIssue(payload, currentUser) {
      const normalizedLocation = normalizeLocation(payload.location)
      const created = await issueRepo.create({
        title: payload.title.trim(),
        description: payload.description.trim(),
        category: payload.category,
        address: payload.address.trim(),
        ...(normalizedLocation ? { location: normalizedLocation } : {}),
        images: Array.isArray(payload.images) ? payload.images : [],
        priority: payload.priority || 'medium',
        reportedBy: currentUser.id,
        status: 'reported',
        statusHistory: [
          {
            status: 'reported',
            changedBy: currentUser.id,
            note: 'Issue reported by citizen.',
            changedAt: new Date(),
          },
        ],
      })

      return serializeIssue(created, currentUser.id)
    },

    async listIssues(query = {}, currentUser = null) {
      const { page, limit } = normalizePagination(query.page, query.limit)
      const geo = parseGeoQuery({
        lat: query.lat,
        lng: query.lng,
        radiusKm: query.radiusKm,
      })
      const filters = {
        search: query.search?.trim() || '',
        category: query.category || 'All',
        status: query.status || 'All',
        priority: query.priority || 'All',
        reportedBy: query.reportedBy || null,
        supportedBy: query.supportedBy || null,
        geo,
      }

      const { items, total } = await issueRepo.findMany({
        filters,
        page,
        limit,
        sort: query.sort === 'oldest' ? 'oldest' : 'newest',
      })

      let issues = items.map((item) => {
        const serialized = serializeIssue(item, currentUser?.id || null)
        if (geo && serialized.location?.coordinates) {
          serialized.distanceKm = haversineDistanceKm(
            [geo.lng, geo.lat],
            serialized.location.coordinates,
          )
        }
        return serialized
      })

      if (geo) {
        issues = issues.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
      }

      return {
        issues,
        ...(geo ? { geo: { lat: geo.lat, lng: geo.lng, radiusKm: geo.radiusKm } } : {}),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      }
    },

    async listNearbyIssues(query = {}, currentUser = null) {
      const geo = parseGeoQuery({
        lat: query.lat,
        lng: query.lng,
        radiusKm: query.radiusKm,
      })
      if (!geo) {
        throw new ApiError(400, 'Latitude (lat) and longitude (lng) are required for nearby queries.')
      }
      return this.listIssues(query, currentUser)
    },

    async getCitizenDashboard(userId) {
      const [reportedRes, supportedRes] = await Promise.all([
        issueRepo.findMany({ filters: { reportedBy: userId }, page: 1, limit: 20, sort: 'newest' }),
        issueRepo.findMany({ filters: { supportedBy: userId }, page: 1, limit: 20, sort: 'newest' }),
      ])

      const reported = reportedRes.items.map((item) => serializeIssue(item, userId))
      const supported = supportedRes.items.map((item) => serializeIssue(item, userId))

      return {
        reported,
        supported,
        summary: {
          reportedCount: reportedRes.total,
          supportedCount: supportedRes.total,
          resolvedCount: reported.filter((i) => i.status === 'resolved').length,
        },
      }
    },

    async getIssueById(id, currentUser = null) {
      const issue = await issueRepo.findById(id)
      if (!issue) {
        throw new ApiError(404, 'Issue not found.')
      }
      return serializeIssue(issue, currentUser?.id || null)
    },

    async updateIssue(id, payload, currentUser) {
      const issue = await issueRepo.findById(id)
      if (!issue) {
        throw new ApiError(404, 'Issue not found.')
      }

      const ownerId = refId(issue.reportedBy)
      const isOwner = ownerId === String(currentUser.id)
      const isAdmin = currentUser.role === 'admin'

      if (!isOwner && !isAdmin) {
        throw new ApiError(403, 'You can only edit issues that you reported.')
      }

      if (!isAdmin && !['reported', 'under_review'].includes(issue.status)) {
        throw new ApiError(400, 'Issues can no longer be edited by the reporter once assigned or in progress.')
      }

      if (payload.title !== undefined) issue.title = payload.title.trim()
      if (payload.description !== undefined) issue.description = payload.description.trim()
      if (payload.category !== undefined) issue.category = payload.category
      if (payload.address !== undefined) issue.address = payload.address.trim()
      if (payload.priority !== undefined) issue.priority = payload.priority
      if (payload.location !== undefined) {
        issue.location = normalizeLocation(payload.location)
      }

      const saved = await issueRepo.save(issue)
      return serializeIssue(saved, currentUser.id)
    },

    async deleteIssue(id, currentUser) {
      const issue = await issueRepo.findById(id)
      if (!issue) {
        throw new ApiError(404, 'Issue not found.')
      }

      const ownerId = refId(issue.reportedBy)
      const isOwner = ownerId === String(currentUser.id)
      const isAdmin = currentUser.role === 'admin'

      if (!isOwner && !isAdmin) {
        throw new ApiError(403, 'You do not have permission to delete this issue.')
      }

      if (!isAdmin && issue.status !== 'reported') {
        throw new ApiError(400, 'Only issues still in reported status can be deleted by their creator.')
      }

      const publicIds = (issue.images || [])
        .map((img) => img.publicId)
        .filter((pid) => typeof pid === 'string' && pid.trim().length > 0)
      const evidencePublicIds = (issue.resolutionEvidence || [])
        .flatMap((evidence) => [
          evidence.publicId,
          ...(evidence.images || []).map((image) => image.publicId),
        ])
        .filter((pid) => typeof pid === 'string' && pid.trim().length > 0)

      await commentRepo.deleteByIssueId(id)
      await embeddingDeleter(id)
      await issueRepo.deleteById(id)
      const allPublicIds = [...publicIds, ...evidencePublicIds]
      if (allPublicIds.length > 0) {
        await mediaDeleter(allPublicIds)
      }
      return { deleted: true, id }
    },

    async supportIssue(id, userId) {
      const existing = await issueRepo.findById(id)
      if (!existing) {
        throw new ApiError(404, 'Issue not found.')
      }

      const updated = await issueRepo.addSupporterAtomic(id, userId)
      if (!updated) {
        throw new ApiError(409, 'You have already supported this issue.')
      }

      return serializeIssue(updated, userId)
    },

    async listComments(issueId) {
      const issue = await issueRepo.findById(issueId)
      if (!issue) {
        throw new ApiError(404, 'Issue not found.')
      }
      const comments = await commentRepo.findByIssueId(issueId)
      return comments.map(serializeComment)
    },

    async addComment(issueId, payload, currentUser) {
      const issue = await issueRepo.findById(issueId)
      if (!issue) {
        throw new ApiError(404, 'Issue not found.')
      }

      const created = await commentRepo.create({
        issue: issueId,
        author: currentUser.id,
        body: payload.body.trim(),
        isOfficialNote: currentUser.role === 'admin' && Boolean(payload.isOfficialNote),
      })

      if (created.isOfficialNote) {
        await activityRecorder({
          issue: issueId,
          actor: currentUser.id,
          action: 'admin_note',
          summary: `Official note added: ${payload.body.trim().slice(0, 240)}`,
          metadata: { commentId: refId(created) },
        })
      }

      return serializeComment(created)
    },

    async listAdminIssues(query = {}) {
      const { page, limit } = normalizePagination(query.page, query.limit)
      const filters = {
        search: query.search?.trim() || '',
        category: query.category || 'All',
        status: query.status || 'All',
        priority: query.priority || 'All',
        assignedTo: query.assignedTo || null,
      }

      const [{ items, total }, countsByStatus] = await Promise.all([
        issueRepo.findMany({ filters, page, limit, sort: query.sort === 'oldest' ? 'oldest' : 'newest' }),
        issueRepo.countByStatus(),
      ])

      return {
        issues: items.map((item) => serializeIssue(item, null, {
          includeResolutionEvidence: true,
          includeAiAssessment: true,
        })),
        countsByStatus,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      }
    },

    async listAssignees() {
      const admins = await userRepo.findAdmins()
      return admins.map((admin) => ({
        id: refId(admin),
        name: admin.name,
        email: admin.email,
        role: admin.role,
      }))
    },

    async updateIssueStatus(issueId, { status, priority, note = '' }, adminUser) {
      const issue = await issueRepo.findById(issueId)
      if (!issue) {
        throw new ApiError(404, 'Issue not found.')
      }

      const previousStatus = issue.status
      const previousPriority = issue.priority
      if (
        status !== previousStatus &&
        !ADMIN_STATUS_TRANSITIONS[previousStatus]?.includes(status)
      ) {
        throw new ApiError(409, `Cannot transition issue from ${previousStatus} to ${status}.`)
      }
      if (status === previousStatus && (priority === undefined || priority === previousPriority)) {
        throw new ApiError(409, 'The issue already has the requested status and priority.')
      }

      issue.status = status
      if (priority !== undefined) {
        issue.priority = priority
      }

      if (status !== previousStatus) {
        issue.statusHistory.push({
          status,
          changedBy: adminUser.id,
          note: note.trim() || `Status updated to ${status}.`,
          changedAt: new Date(),
        })
      }

      const saved = await issueRepo.save(issue)
      await activityRecorder({
        issue: issueId,
        actor: adminUser.id,
        action: 'status_change',
        summary: status !== previousStatus
          ? `Status changed from ${previousStatus} to ${status}.`
          : `Priority changed from ${previousPriority} to ${priority}.`,
        metadata: {
          previousStatus,
          status,
          previousPriority,
          priority: issue.priority,
          note: note.trim(),
        },
      })
      return serializeIssue(saved, adminUser.id, {
        includeResolutionEvidence: true,
        includeAiAssessment: true,
      })
    },

    async assignIssue(issueId, { assignedTo, department, note = '' }, adminUser) {
      const issue = await issueRepo.findById(issueId)
      if (!issue) {
        throw new ApiError(404, 'Issue not found.')
      }

      const previousAssignee = refId(issue.assignedTo)
      const previousDepartment = issue.department || ''
      const previousStatus = issue.status

      if (assignedTo === null) {
        issue.assignedTo = null
      } else if (assignedTo !== undefined) {
        const assignee = await userRepo.findById(assignedTo)
        if (!assignee) {
          throw new ApiError(404, 'Assignee user not found.')
        }
        issue.assignedTo = refId(assignee)
      }

      if (department !== undefined) {
        issue.department = department.trim()
      }

      const shouldTransitionToAssigned =
        (issue.assignedTo || issue.department) &&
        ['reported', 'under_review'].includes(issue.status)

      if (shouldTransitionToAssigned) {
        issue.status = 'assigned'
      }

      const assignmentChanged =
        previousAssignee !== refId(issue.assignedTo) ||
        previousDepartment !== issue.department
      const statusChanged = previousStatus !== issue.status
      if (!assignmentChanged && !statusChanged) {
        throw new ApiError(409, 'The issue already has the requested assignment.')
      }

      if (statusChanged) {
        issue.statusHistory.push({
          status: issue.status,
          changedBy: adminUser.id,
          note: note.trim() || `Assigned${issue.department ? ` to ${issue.department}` : ''}.`,
          changedAt: new Date(),
        })
      }

      const saved = await issueRepo.save(issue)
      await activityRecorder({
        issue: issueId,
        actor: adminUser.id,
        action: 'assignment',
        summary: `Assignment updated${issue.department ? ` for ${issue.department}` : ''}.`,
        metadata: {
          previousAssignee,
          assignedTo: refId(issue.assignedTo),
          previousDepartment,
          department: issue.department,
          note: note.trim(),
        },
      })
      return serializeIssue(saved, adminUser.id, {
        includeResolutionEvidence: true,
        includeAiAssessment: true,
      })
    },

    async submitResolutionEvidence(issueId, { images, note = '' }, currentUser) {
      const issue = await issueRepo.findById(issueId)
      if (!issue) {
        throw new ApiError(404, 'Issue not found.')
      }
      if (currentUser.role !== 'citizen' || refId(issue.reportedBy) !== String(currentUser.id)) {
        throw new ApiError(403, 'Only the citizen who reported this issue can submit resolution evidence.')
      }
      if (!['in_progress', 'reopened'].includes(issue.status)) {
        throw new ApiError(409, 'Resolution evidence can only be submitted for in-progress or reopened issues.')
      }
      if ((issue.resolutionEvidence || []).some((entry) => entry.reviewStatus === 'pending')) {
        throw new ApiError(409, 'Submitted evidence must be reviewed before adding another submission.')
      }

      const evidence = {
        images: images.map(({ url, publicId = '', caption = '' }) => ({ url, publicId, caption })),
        note: note.trim(),
        uploadedBy: currentUser.id,
        uploadedAt: new Date(),
        reviewStatus: 'pending',
      }
      let saved
      if (typeof issueRepo.addResolutionEvidenceAtomic === 'function') {
        saved = await issueRepo.addResolutionEvidenceAtomic({
          issueId,
          reporterId: currentUser.id,
          evidence,
        })
        if (!saved) {
          throw new ApiError(409, 'Evidence cannot be submitted now or another submission is already pending. Refresh and try again.')
        }
      } else {
        issue.resolutionEvidence.push(evidence)
        saved = await issueRepo.save(issue)
      }
      return serializeIssue(saved, currentUser.id)
    },

    async assessResolutionEvidence(issueId, evidenceId, adminUser) {
      if (adminUser.role !== 'admin') {
        throw new ApiError(403, 'Only administrators can request an AI evidence assessment.')
      }
      const issue = await issueRepo.findById(issueId)
      if (!issue) throw new ApiError(404, 'Issue not found.')
      const evidence = (issue.resolutionEvidence || []).find(
        (entry) => refId(entry) === String(evidenceId),
      )
      if (!evidence) throw new ApiError(404, 'Resolution evidence not found.')
      if (evidence.reviewStatus !== 'pending') {
        throw new ApiError(409, 'Only pending resolution evidence can be assessed.')
      }
      if (!['in_progress', 'reopened'].includes(issue.status)) {
        throw new ApiError(409, 'Evidence cannot be assessed while the issue is not in progress or reopened.')
      }

      const assessment = await resolutionEvidenceAnalyzer.analyze({ issue, evidence })
      const analyzedAt = new Date()
      const assessmentRecord = {
        ...assessment,
        analyzedBy: adminUser.id,
        analyzedAt,
      }
      let saved
      if (typeof issueRepo.saveResolutionAssessment === 'function') {
        saved = await issueRepo.saveResolutionAssessment({
          issueId,
          evidenceId,
          assessment: assessmentRecord,
        })
        if (!saved) {
          throw new ApiError(409, 'Evidence was reviewed or the issue changed during assessment. Refresh and try again.')
        }
      } else {
        evidence.aiAssessment = assessmentRecord
        saved = await issueRepo.save(issue)
      }
      await activityRecorder({
        issue: issueId,
        actor: adminUser.id,
        action: 'resolution_assessment',
        summary: `AI resolution evidence assessment: ${assessment.outcome.replaceAll('_', ' ')}.`,
        metadata: {
          evidenceId,
          outcome: assessment.outcome,
          confidence: assessment.confidence,
          imageAnalysisPerformed: assessment.imageAnalysisPerformed,
        },
      })
      return serializeIssue(saved, adminUser.id, {
        includeResolutionEvidence: true,
        includeAiAssessment: true,
      })
    },

    async reviewResolutionEvidence(issueId, evidenceId, { decision, note = '' }, adminUser) {
      if (adminUser.role !== 'admin') {
        throw new ApiError(403, 'Only administrators can review resolution evidence.')
      }
      if (!['approved', 'rejected'].includes(decision)) {
        throw new ApiError(400, 'Decision must be approved or rejected.')
      }
      const issue = await issueRepo.findById(issueId)
      if (!issue) {
        throw new ApiError(404, 'Issue not found.')
      }
      const evidence = (issue.resolutionEvidence || []).find(
        (entry) => refId(entry) === String(evidenceId),
      )
      if (!evidence) {
        throw new ApiError(404, 'Resolution evidence not found.')
      }
      if (evidence.reviewStatus !== 'pending') {
        throw new ApiError(409, 'Resolution evidence has already been reviewed.')
      }
      if (!['in_progress', 'reopened'].includes(issue.status)) {
        throw new ApiError(409, 'Evidence cannot be reviewed while the issue is not in progress or reopened.')
      }

      const reviewedAt = new Date()
      let saved
      if (typeof issueRepo.reviewResolutionEvidence === 'function') {
        saved = await issueRepo.reviewResolutionEvidence({
          issueId,
          evidenceId,
          decision,
          note: note.trim(),
          reviewerId: adminUser.id,
          reviewedAt,
          ...(decision === 'approved'
            ? {
                statusHistoryEntry: {
                  status: 'resolved',
                  changedBy: adminUser.id,
                  note: note.trim() || 'Resolution evidence approved by an administrator.',
                  changedAt: reviewedAt,
                },
              }
            : {}),
        })
        if (!saved) {
          throw new ApiError(409, 'Resolution evidence was already reviewed or the issue changed. Refresh and try again.')
        }
      } else {
        evidence.reviewStatus = decision
        evidence.reviewedBy = adminUser.id
        evidence.reviewedAt = reviewedAt
        evidence.reviewNote = note.trim()
        if (decision === 'approved') {
          issue.status = 'resolved'
          issue.statusHistory.push({
            status: 'resolved',
            changedBy: adminUser.id,
            note: note.trim() || 'Resolution evidence approved by an administrator.',
            changedAt: reviewedAt,
          })
        }
        saved = await issueRepo.save(issue)
      }

      await activityRecorder({
        issue: issueId,
        actor: adminUser.id,
        action: 'resolution_update',
        summary: `Resolution evidence ${decision}.`,
        metadata: {
          evidenceId,
          decision,
          note: note.trim(),
          aiOutcome: evidence.aiAssessment?.outcome || null,
          aiConfidence: evidence.aiAssessment?.confidence ?? null,
          overrodeAiAssessment: Boolean(evidence.aiAssessment) && (
            evidence.aiAssessment.outcome === 'inconclusive' ||
            (evidence.aiAssessment.outcome === 'likely_resolved' && decision === 'rejected') ||
            (evidence.aiAssessment.outcome === 'potentially_unresolved' && decision === 'approved')
          ),
        },
      })
      return serializeIssue(saved, adminUser.id, {
        includeResolutionEvidence: true,
        includeAiAssessment: true,
      })
    },
  }
}

export const issueService = createIssueService({
  activityRecorder: (entry) => AdminActivity.create(entry),
  embeddingDeleter: (id) => defaultIssueEmbeddingRepository.deleteByIssueId(id),
})
