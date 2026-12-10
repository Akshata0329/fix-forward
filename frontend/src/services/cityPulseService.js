export const CITY_PULSE_PAGE_SIZE = 50

export function buildCityPulseQuery(filters, page = 1) {
  return {
    category: filters.category || 'All',
    status: filters.status || 'All',
    priority: filters.priority || 'All',
    page: Math.max(1, Number.parseInt(page, 10) || 1),
    limit: CITY_PULSE_PAGE_SIZE,
    sort: 'newest',
  }
}

export function parseCityPulseResponse(response) {
  const data = response?.data
  if (
    !Array.isArray(data?.issues) ||
    !data.pagination ||
    !Number.isFinite(data.pagination.page) ||
    !Number.isFinite(data.pagination.totalPages) ||
    !Number.isFinite(data.pagination.total)
  ) {
    throw new Error('The issues service returned an unexpected response.')
  }

  return { issues: data.issues, pagination: data.pagination }
}

export function fetchCityPulsePage(filters, page = 1, fetchIssuePage) {
  if (typeof fetchIssuePage !== 'function') {
    throw new TypeError('An issue page request function is required.')
  }
  return fetchIssuePage(buildCityPulseQuery(filters, page))
}
