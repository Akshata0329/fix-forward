import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildCityPulseQuery,
  fetchCityPulsePage,
  parseCityPulseResponse,
} from '../src/services/cityPulseService.js'
import { getMapCoordinates } from '../src/utils/geoPoint.js'

test('City Pulse query combines supported filters and requests the newest 50 issues', () => {
  assert.deepEqual(
    buildCityPulseQuery({
      category: 'Road Damage',
      status: 'in_progress',
      priority: 'critical',
    }, 3),
    {
      category: 'Road Damage',
      status: 'in_progress',
      priority: 'critical',
      page: 3,
      limit: 50,
      sort: 'newest',
    },
  )
})

test('City Pulse page loader passes filters to the existing issues API adapter', async () => {
  let receivedQuery
  const fetchMock = async (query) => {
    receivedQuery = query
    return { data: { issues: [], pagination: { page: query.page } } }
  }

  const response = await fetchCityPulsePage({
    category: 'All',
    status: 'resolved',
    priority: 'high',
  }, 2, fetchMock)

  assert.equal(receivedQuery.status, 'resolved')
  assert.equal(receivedQuery.priority, 'high')
  assert.equal(receivedQuery.page, 2)
  assert.equal(response.data.pagination.page, 2)
})

test('City Pulse page loader requires the existing issue API adapter', () => {
  assert.throws(
    () => fetchCityPulsePage({ category: 'All', status: 'All', priority: 'All' }),
    /request function is required/i,
  )
})

test('empty City Pulse API results parse as a valid empty dataset', () => {
  assert.deepEqual(
    parseCityPulseResponse({
      data: {
        issues: [],
        pagination: { page: 1, totalPages: 1, total: 0 },
      },
    }),
    {
      issues: [],
      pagination: { page: 1, totalPages: 1, total: 0 },
    },
  )
})

test('unexpected City Pulse API responses fail explicitly', () => {
  assert.throws(() => parseCityPulseResponse({ data: { issues: [] } }), /unexpected response/i)
})

test('City Pulse map coordinates require valid GeoJSON [longitude, latitude]', () => {
  assert.deepEqual(getMapCoordinates({ coordinates: [77.59, 12.97] }), {
    lat: 12.97,
    lng: 77.59,
  })
  assert.equal(getMapCoordinates(null), null)
  assert.equal(getMapCoordinates({ coordinates: [181, 12] }), null)
  assert.equal(getMapCoordinates({ coordinates: ['77.59', 12.97] }), null)
})
