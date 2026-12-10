import ApiError from '../utils/ApiError.js'

const MAX_RATE_LIMIT_BUCKETS = 10000

export function createRateLimitMiddleware({
  windowMs,
  maxRequests,
  keyGenerator = (req) => req.ip || 'unknown',
  now = () => Date.now(),
} = {}) {
  if (!Number.isInteger(windowMs) || windowMs < 1 || !Number.isInteger(maxRequests) || maxRequests < 1) {
    throw new TypeError('Rate limit window and request maximum must be positive integers.')
  }

  const buckets = new Map()
  return function rateLimit(req, _res, next) {
    const timestamp = now()
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= timestamp) buckets.delete(key)
    }

    const key = String(keyGenerator(req))
    let bucket = buckets.get(key)
    if (!bucket) {
      if (buckets.size >= MAX_RATE_LIMIT_BUCKETS) {
        return next(new ApiError(429, 'Request capacity is temporarily limited. Please try again later.'))
      }
      bucket = { count: 0, resetAt: timestamp + windowMs }
      buckets.set(key, bucket)
    }

    if (bucket.count >= maxRequests) {
      return next(new ApiError(429, 'Too many requests. Please try again later.'))
    }
    bucket.count += 1
    return next()
  }
}
