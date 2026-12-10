import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { Readable } from 'node:stream'
import mongoose from 'mongoose'
import Issue from '../src/models/Issue.js'
import { getCloudinaryClient, isCloudinaryConfigured } from '../src/config/cloudinary.js'
import {
  MAX_IMAGE_FILE_SIZE_BYTES,
  validateImageFiles,
} from '../src/utils/imageValidation.js'
import { createMediaService } from '../src/services/media.service.js'
import { createIssueService } from '../src/services/issue.service.js'
import {
  haversineDistanceKm,
  isValidLngLat,
  parseGeoQuery,
} from '../src/utils/geo.js'
import { validateCreateIssue } from '../src/middleware/validateIssue.js'
import app from '../src/app.js'

function makeFile({ name = 'photo.jpg', mimetype = 'image/jpeg', size = 1024 } = {}) {
  const signatures = {
    'image/jpeg': Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
    'image/png': Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    'image/webp': Buffer.from('RIFF0000WEBP'),
    'image/gif': Buffer.from('GIF89a'),
  }
  return {
    originalname: name,
    mimetype,
    size,
    buffer: signatures[mimetype] || Buffer.alloc(Math.min(size, 64), 1),
  }
}

function invokeApp(method, url, headers = {}) {
  return new Promise((resolve) => {
    const req = Readable.from([])
    req.method = method
    req.url = url
    req.originalUrl = url
    req.headers = { ...headers }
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

test('Image validation enforces allowed MIME types, file size limit, and file count', () => {
  assert.throws(() => validateImageFiles([]), (err) => err.statusCode === 400)

  assert.throws(
    () => validateImageFiles([makeFile({ mimetype: 'application/pdf' })]),
    (err) => err.statusCode === 400 && /Unsupported image type/.test(err.details[0]),
  )

  assert.throws(
    () => validateImageFiles([makeFile({ size: MAX_IMAGE_FILE_SIZE_BYTES + 1 })]),
    (err) => err.statusCode === 400 && /5 MB/.test(err.details[0]),
  )

  assert.throws(
    () => validateImageFiles([makeFile(), makeFile(), makeFile(), makeFile(), makeFile()]),
    (err) => err.statusCode === 400 && /up to 4 images/.test(err.message),
  )

  assert.doesNotThrow(() => validateImageFiles([makeFile({ mimetype: 'image/png', size: 2048 })]))
  assert.throws(
    () => validateImageFiles([{ ...makeFile(), buffer: Buffer.from('not an image') }]),
    (err) => err.statusCode === 400 && /content does not match/.test(err.details[0]),
  )
})

test('Cloudinary config and MediaService fail honestly when credentials are missing', async () => {
  assert.equal(isCloudinaryConfigured({ cloudName: '', apiKey: '', apiSecret: '' }), false)
  assert.throws(
    () => getCloudinaryClient({ cloudName: '', apiKey: '', apiSecret: '' }),
    (err) => err.statusCode === 503 && /Cloudinary credentials/.test(err.message),
  )

  const unconfiguredService = createMediaService({
    isConfigured: () => false,
    getClient: () => {
      throw new Error('Should not be called')
    },
  })

  await assert.rejects(
    () => unconfiguredService.uploadIssueImages([makeFile()]),
    (err) => err.statusCode === 503 && /not configured/.test(err.message),
  )
})

test('MediaService uploads valid images and rolls back partial uploads on failure', async () => {
  const destroyedIds = []
  const uploadOptions = []
  let uploadCounter = 0

  const mockClient = {
    uploader: {
      upload_stream(options, cb) {
        uploadOptions.push(options)
        uploadCounter += 1
        const current = uploadCounter
        const writable = new EventEmitter()
        writable.end = () => {
          if (current === 99) {
            cb(new Error('Simulated network failure'))
          } else {
            cb(null, {
              secure_url: `https://res.cloudinary.com/demo/image/upload/v1/fixforward_${current}.jpg`,
              public_id: `fixforward/issues/img_${current}`,
            })
          }
        }
        return writable
      },
      async destroy(publicId) {
        destroyedIds.push(publicId)
        return { result: 'ok' }
      },
    },
  }

  const service = createMediaService({
    isConfigured: () => true,
    getClient: () => mockClient,
  })

  const uploaded = await service.uploadIssueImages([makeFile(), makeFile({ mimetype: 'image/webp' })])
  assert.equal(uploaded.length, 2)
  assert.equal(uploaded[0].publicId, 'fixforward/issues/img_1')
  assert.match(uploaded[1].url, /^https:\/\/res\.cloudinary\.com/)
  assert.equal(uploadOptions[0].timeout, 60000)

  // Simulate failure on second upload -> rolls back first upload
  uploadCounter = 97 // 1st becomes 98 (ok), 2nd becomes 99 (fails)
  await assert.rejects(
    () => service.uploadIssueImages([makeFile(), makeFile()]),
    (err) => {
      assert.equal(err.statusCode, 502)
      assert.match(err.message, /Cloudinary upload failed/)
      assert.equal(err.message.includes('Simulated network failure'), false)
      return true
    },
  )
  assert.deepEqual(destroyedIds, ['fixforward/issues/img_98'])
})

test('Geo utilities validate [longitude, latitude] order, radius bounds, and compute haversine distance', () => {
  assert.equal(isValidLngLat(77.5946, 12.9716), true)
  assert.equal(isValidLngLat(190, 12.9716), false)
  assert.equal(isValidLngLat(77.5946, 95), false)

  assert.equal(parseGeoQuery({}), null)
  assert.throws(() => parseGeoQuery({ lat: '12.97' }), (err) => err.statusCode === 400)
  assert.throws(() => parseGeoQuery({ lat: '91', lng: '77.5' }), (err) => err.statusCode === 400)
  assert.throws(() => parseGeoQuery({ lat: '12.97', lng: '77.59', radiusKm: '500' }), (err) => err.statusCode === 400)

  const parsed = parseGeoQuery({ lat: '12.9716', lng: '77.5946', radiusKm: '3' })
  assert.equal(parsed.lng, 77.5946)
  assert.equal(parsed.lat, 12.9716)
  assert.equal(parsed.radiusKm, 3)

  const dist = haversineDistanceKm([77.5946, 12.9716], [77.6408, 12.9784])
  assert.ok(dist > 4 && dist < 6)
})

test('Issue validation and GeoJSON storage preserve [longitude, latitude] order and reject invalid coordinates', async () => {
  validateCreateIssue(
    {
      body: {
        title: 'Waterlogged intersection',
        description: 'Standing rainwater blocks pedestrian crossing near bus stop.',
        category: 'Water & Drainage',
        address: 'MG Road Junction',
        location: { type: 'Point', coordinates: [77.6, 12.97] },
      },
    },
    {},
    (err) => assert.equal(err, undefined),
  )

  validateCreateIssue(
    {
      body: {
        title: 'Bad coordinates test',
        description: 'Testing invalid latitude greater than 90 degrees.',
        category: 'Road Damage',
        address: 'MG Road',
        location: { type: 'Point', coordinates: [77.6, 105] },
      },
    },
    {},
    (err) => {
      assert.equal(err.statusCode, 400)
      assert.match(err.details.join(' '), /longitude, latitude/)
    },
  )

  const issueDoc = new Issue({
    title: 'Broken curb',
    description: 'Curb concrete broken along sidewalk near main avenue.',
    category: 'Road Damage',
    address: 'Brigade Road',
    reportedBy: new mongoose.Types.ObjectId(),
    location: { type: 'Point', coordinates: [77.607, 12.971] },
  })
  await issueDoc.validate()
  assert.deepEqual(Array.from(issueDoc.location.coordinates), [77.607, 12.971])
})

test('IssueService executes geospatial radius filtering, distance sorting, and cleans up Cloudinary images on delete', async () => {
  const store = new Map()
  const deletedMediaBatches = []
  let seq = 1

  const issueRepo = {
    async create(data) {
      const id = `geo-${seq++}`
      const record = {
        ...data,
        _id: id,
        id,
        supporters: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      }
      store.set(id, record)
      return record
    },
    async findById(id) {
      return store.get(id) || null
    },
    async findMany({ filters = {} }) {
      let list = Array.from(store.values())
      if (filters.geo) {
        list = list.filter((item) => {
          if (!item.location?.coordinates) return false
          const d = haversineDistanceKm([filters.geo.lng, filters.geo.lat], item.location.coordinates)
          return d !== null && d <= filters.geo.radiusKm
        })
      }
      return { items: list, total: list.length }
    },
    async deleteById(id) {
      store.delete(id)
    },
  }

  const commentRepo = { async deleteByIssueId() {} }
  const service = createIssueService({
    issueRepo,
    commentRepo,
    mediaDeleter: async (publicIds) => {
      deletedMediaBatches.push(publicIds)
    },
  })

  const citizen = { id: 'u1', name: 'Citizen', role: 'citizen' }

  const nearIssue = await service.createIssue(
    {
      title: 'Nearby pothole',
      description: 'Pothole within 1 km of city center intersection.',
      category: 'Road Damage',
      address: 'Cubbon Park Gate',
      location: { type: 'Point', coordinates: [77.595, 12.976] },
      images: [{ url: 'https://res.cloudinary.com/demo/image/upload/v1/p1.jpg', publicId: 'fixforward/issues/p1' }],
    },
    citizen,
  )

  await service.createIssue(
    {
      title: 'Far suburb streetlight',
      description: 'Streetlight out 20 km away from central coordinates.',
      category: 'Public Lighting',
      address: 'Electronic City',
      location: { type: 'Point', coordinates: [77.677, 12.845] },
    },
    citizen,
  )

  const nearby = await service.listNearbyIssues({ lat: '12.9716', lng: '77.5946', radiusKm: '5' })
  assert.equal(nearby.issues.length, 1)
  assert.equal(nearby.issues[0].id, nearIssue.id)
  assert.equal(typeof nearby.issues[0].distanceKm, 'number')

  await service.deleteIssue(nearIssue.id, citizen)
  assert.deepEqual(deletedMediaBatches, [['fixforward/issues/p1']])
})

test('Express media upload and nearby endpoints enforce auth and query validation', async () => {
  const unauthUpload = await invokeApp('POST', '/api/media/upload')
  assert.equal(unauthUpload.status, 401)

  const badNearby = await invokeApp('GET', '/api/issues/nearby?lat=12.97')
  assert.equal(badNearby.status, 400)
})
