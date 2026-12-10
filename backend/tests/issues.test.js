import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import mongoose from 'mongoose'
import Issue, { ISSUE_STATUSES } from '../src/models/Issue.js'
import Comment from '../src/models/Comment.js'
import { createIssueService, serializeIssue } from '../src/services/issue.service.js'
import {
  validateCreateIssue,
  validateUpdateIssue,
  validateCommentInput,
  validateAdminStatusUpdate,
  validateAdminAssign,
} from '../src/middleware/validateIssue.js'
import app from '../src/app.js'

function createMockIssueEnvironment({ embeddingDeleter } = {}) {
  const issues = new Map()
  const comments = []
  const users = new Map([
    ['u1', { id: 'u1', name: 'Citizen One', email: 'c1@example.com', role: 'citizen', neighbourhood: 'Indiranagar' }],
    ['u2', { id: 'u2', name: 'Citizen Two', email: 'c2@example.com', role: 'citizen', neighbourhood: 'MG Road' }],
    ['a1', { id: 'a1', name: 'Admin One', email: 'admin@example.com', role: 'admin' }],
  ])
  let issueSeq = 1
  let commentSeq = 1

  const hydrateUser = (id) => (id ? users.get(String(id)) || { id: String(id) } : null)

  const toPopulatedIssue = (raw) => ({
    ...raw,
    reportedBy: hydrateUser(raw.reportedBy),
    assignedTo: hydrateUser(raw.assignedTo),
    statusHistory: raw.statusHistory.map((h) => ({
      ...h,
      changedBy: hydrateUser(h.changedBy),
    })),
  })

  const issueRepo = {
    async create(data) {
      const id = `issue-${issueSeq++}`
      const now = new Date()
      const record = {
        _id: id,
        id,
        title: data.title,
        description: data.description,
        category: data.category,
        address: data.address,
        location: data.location || undefined,
        images: data.images || [],
        reportedBy: String(data.reportedBy),
        status: data.status || 'reported',
        priority: data.priority || 'medium',
        assignedTo: null,
        department: '',
        supporters: [],
        statusHistory: data.statusHistory || [],
        resolutionEvidence: [],
        createdAt: now,
        updatedAt: now,
      }
      issues.set(id, record)
      return toPopulatedIssue(record)
    },

    async findById(id) {
      const raw = issues.get(id)
      return raw ? toPopulatedIssue(raw) : null
    },

    async findMany({ filters = {}, page = 1, limit = 12, sort = 'newest' }) {
      let list = Array.from(issues.values())
      if (filters.category && filters.category !== 'All') {
        list = list.filter((i) => i.category === filters.category)
      }
      if (filters.status && filters.status !== 'All') {
        list = list.filter((i) => i.status === filters.status)
      }
      if (filters.priority && filters.priority !== 'All') {
        list = list.filter((i) => i.priority === filters.priority)
      }
      if (filters.reportedBy) {
        list = list.filter((i) => i.reportedBy === String(filters.reportedBy))
      }
      if (filters.supportedBy) {
        list = list.filter((i) => i.supporters.includes(String(filters.supportedBy)))
      }
      if (filters.search) {
        const q = filters.search.toLowerCase()
        list = list.filter(
          (i) =>
            i.title.toLowerCase().includes(q) ||
            i.description.toLowerCase().includes(q) ||
            i.address.toLowerCase().includes(q),
        )
      }

      list.sort((a, b) => (sort === 'oldest' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt))
      const total = list.length
      const start = (page - 1) * limit
      const items = list.slice(start, start + limit).map(toPopulatedIssue)
      return { items, total }
    },

    async countByStatus() {
      const counts = Object.fromEntries(ISSUE_STATUSES.map((s) => [s, 0]))
      for (const item of issues.values()) {
        counts[item.status] = (counts[item.status] || 0) + 1
      }
      return counts
    },

    async save(issueObj) {
      const existing = issues.get(issueObj.id)
      const updated = {
        ...existing,
        title: issueObj.title,
        description: issueObj.description,
        category: issueObj.category,
        address: issueObj.address,
        location: issueObj.location,
        priority: issueObj.priority,
        status: issueObj.status,
        department: issueObj.department,
        assignedTo: typeof issueObj.assignedTo === 'object' && issueObj.assignedTo ? issueObj.assignedTo.id : issueObj.assignedTo,
        statusHistory: issueObj.statusHistory.map((h) => ({
          ...h,
          changedBy: typeof h.changedBy === 'object' && h.changedBy ? h.changedBy.id : h.changedBy,
        })),
        updatedAt: new Date(),
      }
      issues.set(issueObj.id, updated)
      return toPopulatedIssue(updated)
    },

    async deleteById(id) {
      issues.delete(id)
    },

    async addSupporterAtomic(id, userId) {
      const raw = issues.get(id)
      if (!raw || raw.supporters.includes(String(userId))) {
        return null
      }
      raw.supporters.push(String(userId))
      raw.updatedAt = new Date()
      return toPopulatedIssue(raw)
    },
  }

  const commentRepo = {
    async create({ issue, author, body, isOfficialNote }) {
      const record = {
        id: `comment-${commentSeq++}`,
        issue,
        author: hydrateUser(author),
        body,
        isOfficialNote,
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      comments.push(record)
      return record
    },
    async findByIssueId(issueId) {
      return comments.filter((c) => c.issue === issueId)
    },
    async deleteByIssueId(issueId) {
      for (let i = comments.length - 1; i >= 0; i -= 1) {
        if (comments[i].issue === issueId) comments.splice(i, 1)
      }
    },
  }

  const userRepo = {
    async findById(id) {
      return users.get(String(id)) || null
    },
    async findAdmins() {
      return Array.from(users.values()).filter((u) => u.role === 'admin')
    },
  }

  return {
    service: createIssueService({ issueRepo, commentRepo, userRepo, embeddingDeleter }),
    citizen1: users.get('u1'),
    citizen2: users.get('u2'),
    admin1: users.get('a1'),
  }
}

function invokeApp(method, url, body = null, headers = {}) {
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
    const resHeaders = {}
    res.setHeader = (k, v) => { resHeaders[k.toLowerCase()] = v }
    res.getHeader = (k) => resHeaders[k.toLowerCase()]
    res.removeHeader = (k) => { delete resHeaders[k.toLowerCase()] }
    res.status = (code) => { res.statusCode = code; return res }
    res.json = (data) => { resolve({ status: res.statusCode, body: data }); return res }
    res.end = (chunk) => { resolve({ status: res.statusCode, body: chunk?.toString() }) }

    app(req, res)
  })
}

test('Issue serialization preserves ObjectId references as hexadecimal ids', () => {
  const changedBy = new mongoose.Types.ObjectId()
  const serialized = serializeIssue({
    _id: new mongoose.Types.ObjectId(),
    status: 'reported',
    statusHistory: [{ status: 'reported', changedBy, note: 'Reported.', changedAt: new Date() }],
  })

  assert.equal(serialized.statusHistory[0].changedBy.id, changedBy.toHexString())
})

test('Resolution evidence subdocuments receive ids for administrator review', () => {
  const issue = new Issue({
    title: 'Evidence identifier test',
    description: 'This is a synthetic resolution evidence test report.',
    category: 'Other',
    address: 'Integration Test Ward',
    reportedBy: new mongoose.Types.ObjectId(),
    resolutionEvidence: [{ uploadedBy: new mongoose.Types.ObjectId() }],
  })

  assert.match(issue.resolutionEvidence[0]._id.toString(), /^[a-f\d]{24}$/i)
})

test('Issue and Comment Mongoose schemas validate GeoJSON bounds, required fields, and register 2dsphere/text indexes', async () => {
  const badIssue = new Issue({
    title: 'Hi',
    description: 'Too short',
    category: 'UnknownCat',
    address: 'X',
    location: { type: 'Point', coordinates: [999, 10] },
  })
  await assert.rejects(badIssue.validate(), (err) => {
    assert.ok(err.errors.title)
    assert.ok(err.errors.description)
    assert.ok(err.errors.category)
    assert.ok(err.errors.address)
    assert.ok(err.errors.reportedBy)
    assert.ok(err.errors['location.coordinates'])
    return true
  })

  const goodIssue = new Issue({
    title: 'Deep pothole near metro',
    description: 'Large pothole causing traffic slowdown near the metro station entrance.',
    category: 'Road Damage',
    address: 'Indiranagar 100ft Road',
    reportedBy: new mongoose.Types.ObjectId(),
    location: { type: 'Point', coordinates: [77.6408, 12.9784] },
  })
  await goodIssue.validate()

  const indexes = Issue.schema.indexes()
  assert.ok(indexes.some(([spec]) => spec.location === '2dsphere'))
  assert.ok(indexes.some(([spec]) => spec.title === 'text'))

  const goodComment = new Comment({
    issue: new mongoose.Types.ObjectId(),
    author: new mongoose.Types.ObjectId(),
    body: 'Confirmed this hazard earlier today.',
  })
  await goodComment.validate()
})

test('Issue validators reject malformed create, update, comment, status, and assign payloads', () => {
  validateCreateIssue({ body: { title: 'Bad', description: 'Short', category: 'Invalid', address: '' } }, {}, (err) => {
    assert.equal(err.statusCode, 400)
    assert.ok(err.details.length >= 4)
  })

  validateUpdateIssue({ body: {} }, {}, (err) => {
    assert.equal(err.statusCode, 400)
  })

  validateCommentInput({ body: { body: '   ' } }, {}, (err) => {
    assert.equal(err.statusCode, 400)
  })

  validateAdminStatusUpdate({ body: { status: 'not_a_status' } }, {}, (err) => {
    assert.equal(err.statusCode, 400)
  })

  validateAdminAssign({ body: {} }, {}, (err) => {
    assert.equal(err.statusCode, 400)
  })
})

test('IssueService handles creation, ownership enforcement, search, category/status filters, and pagination', async () => {
  const { service, citizen1, citizen2 } = createMockIssueEnvironment()

  const i1 = await service.createIssue(
    {
      title: 'Broken street lamp',
      description: 'Street lamp on 12th Main has been completely dark for four nights.',
      category: 'Public Lighting',
      address: '12th Main, Indiranagar',
      priority: 'high',
    },
    citizen1,
  )
  assert.equal(i1.status, 'reported')
  assert.equal(i1.reportedBy.id, 'u1')
  assert.equal(i1.statusHistory.length, 1)

  await service.createIssue(
    {
      title: 'Overflowing garbage bin',
      description: 'Municipal bin near the park gate has not been cleared in three days.',
      category: 'Cleanliness',
      address: 'Park Gate, MG Road',
    },
    citizen2,
  )
  await service.createIssue(
    {
      title: 'Flooded storm drain',
      description: 'Blocked drain is flooding the crosswalk every time it rains.',
      category: 'Water & Drainage',
      address: 'Church Street',
    },
    citizen1,
  )

  // Ownership check on update & delete
  await assert.rejects(
    () => service.updateIssue(i1.id, { title: 'Hacked title edit' }, citizen2),
    (err) => err.statusCode === 403,
  )
  await assert.rejects(
    () => service.deleteIssue(i1.id, citizen2),
    (err) => err.statusCode === 403,
  )

  const updatedByOwner = await service.updateIssue(i1.id, { title: 'Broken LED street lamp' }, citizen1)
  assert.equal(updatedByOwner.title, 'Broken LED street lamp')

  // Search, category filter, pagination
  const searchRes = await service.listIssues({ search: 'drain' })
  assert.equal(searchRes.issues.length, 1)
  assert.equal(searchRes.issues[0].category, 'Water & Drainage')

  const catRes = await service.listIssues({ category: 'Public Lighting' })
  assert.equal(catRes.issues.length, 1)

  const page1 = await service.listIssues({ page: 1, limit: 2 })
  assert.equal(page1.issues.length, 2)
  assert.equal(page1.pagination.total, 3)
  assert.equal(page1.pagination.totalPages, 2)

  const page2 = await service.listIssues({ page: 2, limit: 2 })
  assert.equal(page2.issues.length, 1)

  const dash = await service.getCitizenDashboard('u1')
  assert.equal(dash.summary.reportedCount, 2)
})

test('IssueService removes cached AI embeddings when an issue is deleted', async () => {
  let deletedEmbeddingIssueId = null
  const { service, citizen1 } = createMockIssueEnvironment({
    embeddingDeleter: async (issueId) => {
      deletedEmbeddingIssueId = issueId
    },
  })
  const issue = await service.createIssue(
    {
      title: 'Damaged sidewalk ramp',
      description: 'The sidewalk ramp surface is broken near the community centre entrance.',
      category: 'Road Damage',
      address: 'Community Centre',
    },
    citizen1,
  )

  const result = await service.deleteIssue(issue.id, citizen1)
  assert.equal(result.deleted, true)
  assert.equal(deletedEmbeddingIssueId, issue.id)
})

test('IssueService prevents duplicate support votes and manages citizen/admin comments', async () => {
  const { service, citizen1, citizen2, admin1 } = createMockIssueEnvironment()

  const created = await service.createIssue(
    {
      title: 'Cracked sidewalk tiles',
      description: 'Loose paving slabs near school crossing create a tripping hazard.',
      category: 'Road Damage',
      address: 'Residency Road',
    },
    citizen1,
  )

  const supported = await service.supportIssue(created.id, citizen2.id)
  assert.equal(supported.supportCount, 1)
  assert.equal(supported.hasSupported, true)

  // Duplicate vote from same user -> 409 Conflict
  await assert.rejects(
    () => service.supportIssue(created.id, citizen2.id),
    (err) => err.statusCode === 409,
  )

  // Citizen comment cannot forge official note
  const cComment = await service.addComment(
    created.id,
    { body: 'I saw this today too.', isOfficialNote: true },
    citizen2,
  )
  assert.equal(cComment.isOfficialNote, false)

  // Admin comment can mark official note
  const aComment = await service.addComment(
    created.id,
    { body: 'Inspection scheduled for tomorrow.', isOfficialNote: true },
    admin1,
  )
  assert.equal(aComment.isOfficialNote, true)

  const allComments = await service.listComments(created.id)
  assert.equal(allComments.length, 2)
})

test('Admin assignment and lifecycle status transitions maintain audit history', async () => {
  const { service, citizen1, admin1 } = createMockIssueEnvironment()

  const created = await service.createIssue(
    {
      title: 'Burst water main valve',
      description: 'Continuous clean water leak from roadside main valve for over 6 hours.',
      category: 'Water & Drainage',
      address: 'Jayanagar 4th Block',
    },
    citizen1,
  )

  const assigned = await service.assignIssue(
    created.id,
    { assignedTo: admin1.id, department: 'Water Supply Board', note: 'Dispatched emergency crew' },
    admin1,
  )
  assert.equal(assigned.status, 'assigned')
  assert.equal(assigned.assignedTo.id, admin1.id)
  assert.equal(assigned.department, 'Water Supply Board')
  assert.equal(assigned.statusHistory.length, 2)

  const resolved = await service.updateIssueStatus(
    created.id,
    { status: 'resolved', priority: 'high', note: 'Valve replaced and pressure restored' },
    admin1,
  )
  assert.equal(resolved.status, 'resolved')
  assert.equal(resolved.priority, 'high')
  assert.equal(resolved.statusHistory.length, 3)
  assert.equal(resolved.statusHistory[2].note, 'Valve replaced and pressure restored')

  // Citizen cannot edit after assignment/resolution
  await assert.rejects(
    () => service.updateIssue(created.id, { title: 'Late edit' }, citizen1),
    (err) => err.statusCode === 400,
  )

  const adminQueue = await service.listAdminIssues({ status: 'resolved' })
  assert.equal(adminQueue.issues.length, 1)
  assert.equal(adminQueue.countsByStatus.resolved, 1)
})

test('Express issue & admin routes enforce authentication/RBAC and fail honestly without MongoDB', async () => {
  const unauthCreate = await invokeApp('POST', '/api/issues', {
    title: 'Missing auth test',
    description: 'Attempting to create without auth token.',
    category: 'Road Damage',
    address: 'MG Road',
  })
  assert.equal(unauthCreate.status, 401)

  const unauthAdmin = await invokeApp('GET', '/api/admin/issues')
  assert.equal(unauthAdmin.status, 401)

  const unauthAiStatus = await invokeApp('GET', '/api/ai/status')
  assert.equal(unauthAiStatus.status, 401)

  const unauthAiAnalysis = await invokeApp('POST', '/api/ai/issues/analyze', {
    title: 'Broken street lamp',
    description: 'Street lamp has been dark for four nights.',
  })
  assert.equal(unauthAiAnalysis.status, 401)

  const listNoDb = await invokeApp('GET', '/api/issues')
  assert.equal(listNoDb.status, 503)
  assert.match(listNoDb.body.message, /Database unavailable/)
})
