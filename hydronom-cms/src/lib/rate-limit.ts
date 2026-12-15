/**
 * Простий ліміт подій у ковзному вікні в пам'яті процесу.
 * Достатньо для одного сервера Next.js; для кількох інстансів потрібне спільне сховище (Redis тощо).
 */
export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>()
  private readonly limit: number
  private readonly windowMs: number
  private readonly maxKeys: number

  constructor(limit: number, windowMs: number, maxKeys = 10_000) {
    this.limit = limit
    this.windowMs = windowMs
    this.maxKeys = maxKeys
  }

  private recent(key: string, now: number): number[] {
    const list = this.hits.get(key)
    if (!list) return []
    const fresh = list.filter((t) => now - t < this.windowMs)
    if (fresh.length) this.hits.set(key, fresh)
    else this.hits.delete(key)
    return fresh
  }

  /** Скільки мілісекунд лишилось до наступної дозволеної події (0 — можна зараз). */
  retryAfterMs(key: string, now = Date.now()): number {
    if (this.limit <= 0) return 0
    const fresh = this.recent(key, now)
    if (fresh.length < this.limit) return 0
    return Math.max(1, this.windowMs - (now - fresh[0]))
  }

  record(key: string, now = Date.now()): void {
    if (this.limit <= 0) return
    const fresh = this.recent(key, now)
    fresh.push(now)
    this.hits.set(key, fresh)
    if (this.hits.size > this.maxKeys) this.prune(now)
  }

  private prune(now: number): void {
    for (const key of Array.from(this.hits.keys())) this.recent(key, now)
    while (this.hits.size > this.maxKeys) {
      const oldest = this.hits.keys().next().value
      if (oldest === undefined) break
      this.hits.delete(oldest)
    }
  }
}

function readPositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw)
  return Number.isInteger(n) && n >= 0 ? n : fallback
}

/**
 * IP клієнта з заголовків реверс-проксі. Заголовки довіряються лише коли сервер стоїть
 * за своїм проксі (TRUST_PROXY=true). Інакше клієнт може підставити будь-який IP і
 * обійти ліміт, тож повертаємо 'unknown' (працює ліміт за телефоном).
 * Береться останній IP у x-forwarded-for: його дописує проксі, а перший може підробити клієнт.
 */
export function getClientIp(headers: Headers, trustProxy = process.env.TRUST_PROXY === 'true'): string {
  if (!trustProxy) return 'unknown'
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) {
    const last = forwarded.split(',').map((s) => s.trim()).filter(Boolean).pop()
    if (last) return last
  }
  return headers.get('x-real-ip')?.trim() || 'unknown'
}

interface CheckoutLimiters {
  byIp: SlidingWindowLimiter
  byPhone: SlidingWindowLimiter
}

const g = globalThis as unknown as { __hydronomCheckoutLimiters?: CheckoutLimiters }

export function getCheckoutLimiters(env: Record<string, string | undefined> = process.env): CheckoutLimiters {
  if (!g.__hydronomCheckoutLimiters) {
    const windowMs = readPositiveInt(env.CHECKOUT_LIMIT_WINDOW_MINUTES, 60) * 60_000
    g.__hydronomCheckoutLimiters = {
      byIp: new SlidingWindowLimiter(readPositiveInt(env.CHECKOUT_LIMIT_PER_IP, 10), windowMs),
      byPhone: new SlidingWindowLimiter(readPositiveInt(env.CHECKOUT_LIMIT_PER_PHONE, 5), windowMs),
    }
  }
  return g.__hydronomCheckoutLimiters
}
