interface Bucket {
  tokens: number
  lastRefill: number
}

/**
 * Token bucket rate limiter.
 * Each unique ID gets a bucket that refills over time.
 * Returns true from check() if the request is allowed, false if rate limited.
 */
export class RateLimiter {
  private buckets = new Map<string, Bucket>()
  private maxTokens: number
  private refillRate: number // tokens per millisecond

  constructor(maxPerMinute: number) {
    this.maxTokens = maxPerMinute
    this.refillRate = maxPerMinute / 60000
  }

  check(id: string): boolean {
    const now = Date.now()

    let bucket = this.buckets.get(id)
    if (!bucket) {
      bucket = { tokens: this.maxTokens, lastRefill: now }
      this.buckets.set(id, bucket)
    }

    // Refill tokens based on elapsed time
    const elapsed = now - bucket.lastRefill
    bucket.tokens = Math.min(this.maxTokens, bucket.tokens + elapsed * this.refillRate)
    bucket.lastRefill = now

    // Check if we can consume a token
    if (bucket.tokens >= 1) {
      bucket.tokens -= 1
      return true
    }

    return false
  }
}
