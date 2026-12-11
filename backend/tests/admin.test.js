import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import express from 'express'
import { createAdminService, calculateCommunityImpact } from '../src/services/admin.service.js'
import { createAdminController } from '../src/controllers/admin.controller.js'
import { createAdminRouter } from '../src/routes/admin.routes.js'
import { createIssueService, serializeIssue } from '../src/services/issue.service.js'
import {
  validateResolutionEvidenceAssessment,
  validateResolutionEvidenceInput,
  validateResolutionEvidenceReview,
} from '../src/middleware/validateIssue.js'
import { errorHandler } from '../src/middleware/errorHandler.js'
import app from '../src/app.js'

function invokeApp(method, url, body = null, headers = {}, appInstance = app) {
  return new Promise((resolve) => {
    const payload = body === null ? null : JSON.stringify(body)
    const req = payload === null ? Readable.from([]) : Readable.from([Buffer.from(payload)])
    req.method = method
    req.url = url
    req.originalUrl = url
    req.headers = { ...headers }
    if (payload !== null) {
      req.headers['content-type'] = 'application/json'
      req.headers['content-length'] = String(Buffer.byteLength(payload))
    }
    req.socket = {}
    req.connection = {}

    const res = new EventEmitter()
    res.statusCode = 200
    res.locals = {}
    const responseHeaders = {}
    res.setHeader = (key, value) => { responseHeaders[key.toLowerCase()] = value }
    res.getHeader = (key) => responseHeaders[key.toLowerCase()]
    res.removeHeader = (key) => { delete responseHeaders[key.toLowerCase()] }
    res.status = (status) => { res.statusCode = status; return res }
    res.json = (data) => { resolve({ status: res.statusCode, body: data }); return res }
    res.end = (chunk) => { resolve({ status: res.statusCode, body: chunk?.toString() }) }
    appInstance(req, res)
  })
}

function createEvidenceFixture({ resolutionEvidenceAnalyzer } = {}) {
  const citizen = { id: 'citizen-1', role: 'citizen', name: 'Citizen' }
  const anotherCitizen = { id: 'citizen-2', role: 'citizen', name: 'Other Citizen' }
  const admin = { id: 'admin-1', role: 'admin', name: 'Admin' }
  const issue = {
    id: 'issue-1',
    title: 'Water leak fixed',
    description: 'A damaged water pipe is leaking near a road.',
    category: 'Water & Drainage',
    address: 'Central Road',
    reportedBy: citizen,
    status: 'in_progress',
    priority: 'medium',
    assignedTo: null,
    department: '',
    supporters: [],
    statusHistory: [{ status: 'in_progress', changedBy: admin, changedAt: new Date() }],
    resolutionEvidence: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  }
  const activities = []
  let evidenceNumber = 0
  const issueRepo = {
    async findById(id) {
      return id === issue.id ? issue : null
    },
    async findMany() {
      return { items: [issue], total: 1 }
    },
    async countByStatus() {
      return { [issue.status]: 1 }
    },
    async save(document) {
      for (const evidence of document.resolutionEvidence) {
        if (!evidence.id) {
          evidence.id = `evidence-${++evidenceNumber}`
          evidence._id = evidence.id
        }
      }
      document.updatedAt = new Date()
      return document
    },
  }
  const commentRepo = {
    async create(comment) {
      return { id: 'comment-1', ...comment, author: admin, createdAt: new Date() }
    },
  }
  const userRepo = {
    async findById(id) {
      return id === 'admin-2' ? { id, role: 'admin', name: 'Second Admin' } : null
    },
  }
  const service = createIssueService({
    issueRepo,
    commentRepo,
    userRepo,
    activityRecorder: async (entry) => activities.push(entry),
    resolutionEvidenceAnalyzer,
  })
  return { service, issue, activities, citizen, anotherCitizen, admin }
}

function validationResult(validator, params = {}, body = {}) {
  let error = null
  validator({ params, body }, null, (nextError) => { error = nextError || null })
  return error
}

test('admin overview and analytics use injected aggregation results and normalize empty data', async () => {
  const repo = {
    async aggregateOverview() {
      return {
        totalIssues: 3,
        unresolved: 2,
        inProgress: 1,
        resolvedIssues: 1,
        highPriorityUnresolved: 1,
        reopenedIssues: 0,
        avgResolutionHours: 12,
        reported: 1,
        under_review: 0,
        assigned: 0,
        resolved: 1,
        reopened: 0,
      }
    },
    async findRecentIssues() { return [] },
    async findActivities() { return { items: [], total: 0 } },
    async aggregateAnalytics() {
      return {
        byCategory: [{ _id: 'Road Damage', count: 2 }],
        byStatus: [{ _id: 'resolved', count: 1 }],
        byPriority: [{ _id: 'high', count: 1 }],
        monthlyTrends: [{ _id: '2026-03', reported: 3, resolved: 1 }],
        summary: [{
          totalIssues: 3,
          resolvedIssues: 1,
          reopenedIssues: 0,
          highPriorityUnresolved: 1,
          avgResolutionHours: 12,
        }],
        neighbourhoodDistribution: [{
          _id: 'North Ward',
          total: 3,
          resolved: 1,
          unresolved: 2,
          highPriorityUnresolved: 1,
          avgResolutionHours: 12,
        }],
      }
    },
  }
  const service = createAdminService({ adminRepo: repo })
  const overview = await service.getOverview()
  assert.deepEqual(overview.kpis, {
    totalReported: 3,
    unresolved: 2,
    inProgress: 1,
    resolved: 1,
    highPriorityOpen: 1,
  })
  assert.equal(overview.communityImpact.hasData, true)
  assert.equal(overview.recentActivity.length, 0)

  const analytics = await service.getAnalytics({})
  assert.equal(analytics.byCategory.find((row) => row.category === 'Road Damage').count, 2)
  assert.equal(analytics.byCategory.find((row) => row.category === 'Other').count, 0)
  assert.equal(analytics.summary.resolutionRate, 33.3)
  assert.equal(analytics.summary.avgResolutionHours, 12)
  assert.equal(analytics.monthlyTrends[0].reported, 3)
  assert.equal(analytics.neighbourhoodDistribution[0].resolutionRate, 33.3)

  repo.aggregateOverview = async () => ({
    totalIssues: 0,
    unresolved: 0,
    inProgress: 0,
    resolvedIssues: 0,
    highPriorityUnresolved: 0,
    reopenedIssues: 0,
    avgResolutionHours: null,
    reported: 0,
    under_review: 0,
    assigned: 0,
    resolved: 0,
    reopened: 0,
  })
  repo.aggregateAnalytics = async () => ({
    byCategory: [],
    byStatus: [],
    byPriority: [],
    monthlyTrends: [],
    summary: [],
    neighbourhoodDistribution: [],
  })
  const emptyOverview = await service.getOverview()
  const emptyAnalytics = await service.getAnalytics({})
  assert.equal(emptyOverview.kpis.totalReported, 0)
  assert.equal(emptyOverview.communityImpact.hasData, false)
  assert.equal(emptyAnalytics.summary.resolutionRate, 0)
  assert.equal(emptyAnalytics.summary.avgResolutionHours, null)
  assert.equal(emptyAnalytics.monthlyTrends.length, 0)
  assert.equal(emptyAnalytics.neighbourhoodDistribution.length, 0)

  await assert.rejects(
    () => service.getAnalytics({ startDate: 'not-a-date' }),
    (error) => error.statusCode === 400,
  )
  await assert.rejects(
    () => service.getAnalytics({ startDate: '2026-03-02', endDate: '2026-03-01' }),
    (error) => error.statusCode === 400,
  )
})

test('community impact uses outcome ratios instead of report volume', () => {
  const createdAt = new Date('2026-01-01T00:00:00Z')
  const resolvedAt = new Date('2026-01-01T12:00:00Z')
  const pair = [
    { status: 'resolved', priority: 'low', createdAt, statusHistory: [{ status: 'resolved', changedAt: resolvedAt }] },
    { status: 'in_progress', priority: 'critical', createdAt, statusHistory: [] },
  ]
  const scaledPair = [
    ...pair,
    ...pair.map((issue) => ({ ...issue, statusHistory: issue.statusHistory.map((entry) => ({ ...entry })) })),
  ]
  assert.equal(calculateCommunityImpact(pair).score, calculateCommunityImpact(scaledPair).score)
  assert.equal(calculateCommunityImpact([]).hasData, false)
})

test('admin activity history is recorded through the injected repository', async () => {
  const records = []
  const service = createAdminService({
    adminRepo: {
      async recordActivity(entry) {
        records.push(entry)
        return { id: 'activity-1', ...entry, createdAt: new Date() }
      },
    },
  })
  await service.recordActivity({
    issue: 'issue-1',
    actor: 'admin-1',
    action: 'assignment',
    summary: 'Assignment updated.',
  })
  assert.equal(records.length, 1)
  assert.equal(records[0].actor, 'admin-1')
  assert.equal(records[0].issue, 'issue-1')
})

test('admin map service passes validated filters and handles coordinate-less issues', async () => {
  let receivedQuery
  const service = createAdminService({
    adminRepo: {
      async findMapIssues(query) {
        receivedQuery = query
        return { items: [], totalWithCoordinates: 0, withoutCoordinatesCount: 2 }
      },
    },
  })
  const result = await service.getMapIssues({
    category: 'Road Damage',
    status: 'in_progress',
    priority: 'high',
    lat: '12.97',
    lng: '77.59',
    radiusKm: '5',
  })
  assert.equal(receivedQuery.category, 'Road Damage')
  assert.equal(receivedQuery.status, 'in_progress')
  assert.equal(receivedQuery.priority, 'high')
  assert.equal(receivedQuery.geo.radiusKm, 5)
  assert.equal(result.issues.length, 0)
  assert.equal(result.withoutCoordinatesCount, 2)

  await assert.rejects(
    () => service.getMapIssues({ status: 'invalid' }),
    (error) => error.statusCode === 400,
  )
})

test('admin issue actions record one activity each and reject no-op or invalid transitions', async () => {
  const fixture = createEvidenceFixture()
  const { service, issue, activities, admin } = fixture

  await service.updateIssueStatus(
    issue.id,
    { status: 'resolved', note: 'Repair completed.' },
    admin,
  )
  await assert.rejects(
    () => service.updateIssueStatus(issue.id, { status: 'resolved' }, admin),
    (error) => error.statusCode === 409,
  )
  await service.assignIssue(
    issue.id,
    { assignedTo: 'admin-2', department: 'Public Works' },
    admin,
  )
  await service.addComment(
    issue.id,
    { body: 'Inspection scheduled.', isOfficialNote: true },
    admin,
  )

  assert.deepEqual(activities.map((entry) => entry.action), [
    'status_change',
    'assignment',
    'admin_note',
  ])
  await assert.rejects(
    () => service.updateIssueStatus(issue.id, { status: 'reported' }, admin),
    (error) => error.statusCode === 409,
  )
  assert.equal(activities.length, 3)
})

test('resolution evidence requires uploaded image URLs and valid review decisions', () => {
  assert.equal(validationResult(validateResolutionEvidenceInput, {}, {
    images: [{ url: 'https://images.example/evidence.jpg', publicId: 'evidence-1' }],
    note: 'Repair complete.',
  }), null)
  assert.equal(validationResult(validateResolutionEvidenceInput, {}, { images: [] })?.statusCode, 400)
  assert.equal(validationResult(validateResolutionEvidenceReview, { evidenceId: 'a'.repeat(24) }, {
    decision: 'approved',
  }), null)
  assert.equal(validationResult(validateResolutionEvidenceReview, { evidenceId: 'bad-id' }, {
    decision: 'approve',
  })?.statusCode, 400)
  assert.equal(validationResult(validateResolutionEvidenceAssessment, {
    id: 'a'.repeat(24),
    evidenceId: 'b'.repeat(24),
  }), null)
  assert.equal(validationResult(validateResolutionEvidenceAssessment, {
    id: 'bad',
    evidenceId: 'b'.repeat(24),
  })?.statusCode, 400)
})

test('resolution evidence and AI analysis are private to the issue reporter and administrators', () => {
  const issue = {
    id: 'issue-1',
    reportedBy: { id: 'citizen-1', name: 'Reporter' },
    resolutionEvidence: [{
      id: 'evidence-1',
      images: [{ url: 'https://res.cloudinary.com/private/image/upload/evidence.jpg' }],
      note: 'Repair complete.',
      reviewStatus: 'pending',
      aiAssessment: {
        outcome: 'inconclusive',
        confidence: 0.4,
        reasoning: 'There is not enough evidence.',
        addressedAspects: [],
        missingOrContradictoryEvidence: ['Need a closer view.'],
        limitations: [],
        imageAnalysisPerformed: false,
        analyzedBy: { id: 'admin-1', name: 'Reviewer' },
        analyzedAt: new Date(),
      },
    }],
  }
  assert.deepEqual(serializeIssue(issue, 'unrelated-citizen').resolutionEvidence, [])
  assert.equal(serializeIssue(issue, 'citizen-1').resolutionEvidence[0].images.length, 1)
  assert.equal(serializeIssue(issue, 'citizen-1').resolutionEvidence[0].aiAssessment, undefined)
  assert.equal(
    serializeIssue(issue, null, {
      includeResolutionEvidence: true,
      includeAiAssessment: true,
    }).resolutionEvidence[0].aiAssessment.outcome,
    'inconclusive',
  )
})

test('citizen evidence stays pending until an admin decision; approve and reject are audited', async () => {
  const fixture = createEvidenceFixture()
  const { service, issue, activities, citizen, anotherCitizen, admin } = fixture
  const evidenceImages = [{ url: 'https://images.example/fixed-pipe.jpg', publicId: 'fixforward/evidence-1' }]

  await assert.rejects(
    () => service.submitResolutionEvidence(issue.id, { images: evidenceImages }, anotherCitizen),
    (error) => error.statusCode === 403,
  )

  const submitted = await service.submitResolutionEvidence(
    issue.id,
    { images: evidenceImages, note: 'The leak has been repaired.' },
    citizen,
  )
  assert.equal(submitted.status, 'in_progress')
  assert.equal(submitted.resolutionEvidence[0].reviewStatus, 'pending')
  assert.equal(activities.length, 0)

  await assert.rejects(
    () => service.submitResolutionEvidence(issue.id, { images: evidenceImages }, citizen),
    (error) => error.statusCode === 409,
  )
  await assert.rejects(
    () => service.reviewResolutionEvidence(issue.id, 'evidence-1', { decision: 'approved' }, citizen),
    (error) => error.statusCode === 403,
  )

  const approved = await service.reviewResolutionEvidence(
    issue.id,
    'evidence-1',
    { decision: 'approved', note: 'Repair verified.' },
    admin,
  )
  assert.equal(approved.status, 'resolved')
  assert.equal(approved.resolutionEvidence[0].reviewStatus, 'approved')
  assert.equal(approved.resolutionEvidence[0].reviewedBy.id, admin.id)
  assert.equal(approved.statusHistory.at(-1).status, 'resolved')
  assert.equal(activities.length, 1)
  assert.equal(activities[0].action, 'resolution_update')
  await assert.rejects(
    () => service.reviewResolutionEvidence(issue.id, 'evidence-1', { decision: 'approved' }, admin),
    (error) => error.statusCode === 409,
  )
  assert.equal(activities.length, 1)
})

test('AI assessment outcomes remain advisory and a human override is recorded', async () => {
  for (const [outcome, decision, expectedOverride] of [
    ['likely_resolved', 'rejected', true],
    ['potentially_unresolved', 'approved', true],
    ['inconclusive', 'rejected', true],
  ]) {
    const fixture = createEvidenceFixture({
      resolutionEvidenceAnalyzer: {
        async analyze() {
          return {
            outcome,
            confidence: 0.82,
            reasoning: `Assessment result: ${outcome}.`,
            addressedAspects: ['Reported water leak'],
            missingOrContradictoryEvidence: ['No wider scene photo'],
            limitations: ['AI assessment is advisory.'],
            imageAnalysisPerformed: false,
          }
        },
      },
    })
    const { service, issue, activities, citizen, admin } = fixture
    const submitted = await service.submitResolutionEvidence(issue.id, {
      images: [{ url: 'https://images.example/fixed-pipe.jpg' }],
      note: 'The pipe was repaired.',
    }, citizen)
    const evidenceId = submitted.resolutionEvidence[0].id
    const assessed = await service.assessResolutionEvidence(issue.id, evidenceId, admin)

    assert.equal(assessed.status, 'in_progress')
    assert.equal(assessed.resolutionEvidence[0].aiAssessment.outcome, outcome)
    assert.equal(assessed.resolutionEvidence[0].aiAssessment.analyzedBy.id, admin.id)
    assert.equal(activities[0].action, 'resolution_assessment')
    assert.equal(activities.length, 1)

    const reviewed = await service.reviewResolutionEvidence(
      issue.id,
      evidenceId,
      { decision, note: 'Human review decision.' },
      admin,
    )
    assert.equal(reviewed.resolutionEvidence[0].reviewStatus, decision)
    assert.equal(reviewed.status, decision === 'approved' ? 'resolved' : 'in_progress')
    assert.equal(activities[1].metadata.overrodeAiAssessment, expectedOverride)
    assert.equal(activities[1].metadata.aiOutcome, outcome)
  }
})

test('evidence assessment rejects unauthorized reviewers, reviewed evidence and invalid issue states', async () => {
  const fixture = createEvidenceFixture({
    resolutionEvidenceAnalyzer: { analyze: async () => assert.fail('Assessment must not run.') },
  })
  const { service, issue, citizen, anotherCitizen, admin } = fixture
  const submitted = await service.submitResolutionEvidence(issue.id, {
    images: [{ url: 'https://images.example/fixed-pipe.jpg' }],
  }, citizen)
  const evidenceId = submitted.resolutionEvidence[0].id

  await assert.rejects(
    () => service.assessResolutionEvidence(issue.id, evidenceId, anotherCitizen),
    (error) => error.statusCode === 403,
  )
  issue.status = 'reported'
  await assert.rejects(
    () => service.assessResolutionEvidence(issue.id, evidenceId, admin),
    (error) => error.statusCode === 409,
  )

  issue.status = 'in_progress'
  issue.resolutionEvidence[0].reviewStatus = 'rejected'
  await assert.rejects(
    () => service.assessResolutionEvidence(issue.id, evidenceId, admin),
    (error) => error.statusCode === 409,
  )
})

test('resolution evidence submission uses atomic duplicate protection', async () => {
  const citizen = { id: 'citizen-1', role: 'citizen' }
  const issue = {
    id: 'issue-1',
    reportedBy: citizen,
    status: 'in_progress',
    resolutionEvidence: [],
  }
  let atomicCalls = 0
  const service = createIssueService({
    issueRepo: {
      async findById() { return { ...issue, resolutionEvidence: [] } },
      async addResolutionEvidenceAtomic({ issueId, reporterId, evidence }) {
        atomicCalls += 1
        assert.equal(issueId, issue.id)
        assert.equal(reporterId, citizen.id)
        if (issue.resolutionEvidence.some((item) => item.reviewStatus === 'pending')) return null
        issue.resolutionEvidence.push({ ...evidence, id: 'atomic-evidence-1' })
        return issue
      },
    },
  })

  await service.submitResolutionEvidence(issue.id, {
    images: [{ url: 'https://images.example/repair.jpg' }],
  }, citizen)
  await assert.rejects(
    () => service.submitResolutionEvidence(issue.id, {
      images: [{ url: 'https://images.example/duplicate.jpg' }],
    }, citizen),
    (error) => error.statusCode === 409,
  )
  assert.equal(atomicCalls, 2)
  assert.equal(issue.resolutionEvidence.length, 1)
})

test('rejecting resolution evidence keeps the issue unresolved and invalid transitions fail', async () => {
  const fixture = createEvidenceFixture()
  const { service, issue, citizen, admin, activities } = fixture
  const submitted = await service.submitResolutionEvidence(
    issue.id,
    { images: [{ url: 'https://images.example/fixed-pipe.jpg' }] },
    citizen,
  )
  const evidenceId = submitted.resolutionEvidence[0].id
  const originalHistoryLength = issue.statusHistory.length

  const rejected = await service.reviewResolutionEvidence(
    issue.id,
    evidenceId,
    { decision: 'rejected', note: 'Please provide a clearer photo.' },
    admin,
  )
  assert.equal(rejected.status, 'in_progress')
  assert.equal(rejected.resolutionEvidence[0].reviewStatus, 'rejected')
  assert.equal(rejected.resolutionEvidence[0].reviewNote, 'Please provide a clearer photo.')
  assert.equal(rejected.statusHistory.length, originalHistoryLength)
  assert.equal(activities.length, 1)
  assert.equal(activities[0].metadata.decision, 'rejected')
  await assert.rejects(
    () => service.assessResolutionEvidence(issue.id, evidenceId, admin),
    (error) => error.statusCode === 409,
  )
  const resubmitted = await service.submitResolutionEvidence(
    issue.id,
    { images: [{ url: 'https://images.example/fixed-pipe-again.jpg' }], note: 'A new photo after repair.' },
    citizen,
  )
  assert.equal(resubmitted.resolutionEvidence.at(-1).reviewStatus, 'pending')
  assert.notEqual(resubmitted.resolutionEvidence.at(-1).id, evidenceId)

  issue.status = 'reported'
  await assert.rejects(
    () => service.updateIssueStatus(issue.id, { status: 'resolved' }, admin),
    (error) => error.statusCode === 409,
  )
  await assert.rejects(
    () => service.submitResolutionEvidence(
      issue.id,
      { images: [{ url: 'https://images.example/fixed-pipe.jpg' }] },
      citizen,
    ),
    (error) => error.statusCode === 409,
  )
})

test('admin APIs and evidence review reject unauthenticated requests', async () => {
  const overview = await invokeApp('GET', '/api/admin/overview')
  assert.equal(overview.status, 401)
  const analytics = await invokeApp('GET', '/api/admin/analytics')
  assert.equal(analytics.status, 401)
  const review = await invokeApp('PATCH', `/api/admin/issues/${'a'.repeat(24)}/resolution-evidence/${'b'.repeat(24)}`, {
    decision: 'approved',
  })
  assert.equal(review.status, 401)
  const assessment = await invokeApp(
    'POST',
    `/api/admin/issues/${'a'.repeat(24)}/resolution-evidence/${'b'.repeat(24)}/assess`,
  )
  assert.equal(assessment.status, 401)
})

test('admin overview, analytics, map and activity endpoints are role-protected and injectable', async () => {
  const adminService = {
    async getOverview() { return { kpis: { totalReported: 8, unresolved: 5 } } },
    async getAnalytics(query) { return { dateRange: query, summary: { totalIssues: 8 } } },
    async getMapIssues(query) { return { filters: query, issues: [], withoutCoordinatesCount: 2 } },
    async getActivity(query) { return { activities: [], pagination: { page: Number(query.page || 1) } } },
  }
  const issueService = {
    async assessResolutionEvidence(id, evidenceId, actor) {
      return { id, evidenceId, outcome: 'inconclusive', reviewer: actor.id }
    },
    async reviewResolutionEvidence(id, evidenceId, body, actor) {
      return { id, evidenceId, decision: body.decision, reviewer: actor.id }
    },
  }
  const testApp = express()
  testApp.use(express.json())
  testApp.use('/api/admin', createAdminRouter({
    authenticateMiddleware(req, _res, next) {
      if (req.headers['x-test-role']) {
        req.user = { id: 'test-user', role: req.headers['x-test-role'] }
      }
      next()
    },
    handlers: createAdminController({ adminService, issueService }),
  }))
  testApp.use(errorHandler)

  const citizenRequest = await invokeApp(
    'GET',
    '/api/admin/overview',
    null,
    { 'x-test-role': 'citizen' },
    testApp,
  )
  assert.equal(citizenRequest.status, 403)

  const overview = await invokeApp(
    'GET',
    '/api/admin/overview',
    null,
    { 'x-test-role': 'admin' },
    testApp,
  )
  assert.equal(overview.status, 200)
  assert.equal(overview.body.data.kpis.totalReported, 8)

  const analytics = await invokeApp(
    'GET',
    '/api/admin/analytics?startDate=2026-01-01',
    null,
    { 'x-test-role': 'admin' },
    testApp,
  )
  assert.equal(analytics.status, 200)
  assert.equal(analytics.body.data.dateRange.startDate, '2026-01-01')

  const map = await invokeApp(
    'GET',
    '/api/admin/map?status=in_progress',
    null,
    { 'x-test-role': 'admin' },
    testApp,
  )
  assert.equal(map.status, 200)
  assert.equal(map.body.data.filters.status, 'in_progress')

  const activity = await invokeApp(
    'GET',
    '/api/admin/activity?page=2',
    null,
    { 'x-test-role': 'admin' },
    testApp,
  )
  assert.equal(activity.status, 200)
  assert.equal(activity.body.data.pagination.page, 2)

  const review = await invokeApp(
    'PATCH',
    `/api/admin/issues/${'a'.repeat(24)}/resolution-evidence/${'b'.repeat(24)}`,
    { decision: 'approved' },
    { 'x-test-role': 'admin', 'content-type': 'application/json' },
    testApp,
  )
  assert.equal(review.status, 200)
  assert.equal(review.body.data.issue.reviewer, 'test-user')

  const citizenAssessment = await invokeApp(
    'POST',
    `/api/admin/issues/${'a'.repeat(24)}/resolution-evidence/${'b'.repeat(24)}/assess`,
    null,
    { 'x-test-role': 'citizen' },
    testApp,
  )
  assert.equal(citizenAssessment.status, 403)
  const adminAssessment = await invokeApp(
    'POST',
    `/api/admin/issues/${'a'.repeat(24)}/resolution-evidence/${'b'.repeat(24)}/assess`,
    null,
    { 'x-test-role': 'admin' },
    testApp,
  )
  assert.equal(adminAssessment.status, 200)
  assert.equal(adminAssessment.body.data.issue.outcome, 'inconclusive')
})

test('validateResolutionEvidenceInput rejects invalid or unsafe image URLs', () => {
  for (const badUrl of ['not-a-url', 'javascript:alert(1)', 'ftp://files.example/fix.jpg', '']) {
    const err = validationResult(validateResolutionEvidenceInput, {}, {
      images: [{ url: badUrl }],
    })
    assert.equal(err?.statusCode, 400)
  }
})

test('admin listing, status update, and assignment preserve resolutionEvidence for non-reporter admins', async () => {
  const fixture = createEvidenceFixture()
  const { service, issue, citizen, admin } = fixture

  await service.submitResolutionEvidence(
    issue.id,
    { images: [{ url: 'https://images.example/repaired.jpg', publicId: 'evidence-1' }], note: 'Done.' },
    citizen,
  )

  const listed = await service.listAdminIssues({ page: 1, limit: 10 })
  assert.equal(listed.issues.length, 1)
  assert.equal(listed.issues[0].resolutionEvidence.length, 1)
  assert.equal(listed.issues[0].resolutionEvidence[0].reviewStatus, 'pending')

  const assigned = await service.assignIssue(
    issue.id,
    { assignedTo: 'admin-2', department: 'Water Board', note: 'Verify fix.' },
    admin,
  )
  assert.equal(assigned.resolutionEvidence.length, 1)
  assert.equal(assigned.resolutionEvidence[0].reviewStatus, 'pending')

  const updated = await service.updateIssueStatus(
    issue.id,
    { status: 'reopened', priority: 'high', note: 'Checking before closure.' },
    admin,
  )
  assert.equal(updated.resolutionEvidence.length, 1)
  assert.equal(updated.resolutionEvidence[0].reviewStatus, 'pending')
})
