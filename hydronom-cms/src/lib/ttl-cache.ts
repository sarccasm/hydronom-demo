/**
 * Короткий кеш у пам'яті процесу. Захищає базу й зовнішні сервіси від повторних однакових запитів,
 * зокрема під час навантаження. Файл без зовнішніх залежностей, щоб його можна було перевіряти тестами.
 */

export class TtlCache<T> {
  private readonly entries = new Map<string, { value: T; expiresAt: number }>()
  private readonly ttlMs: number
  private readonly maxEntries: number

  constructor(ttlMs: number, maxEntries = 500) {
    this.ttlMs = ttlMs
    this.maxEntries = maxEntries
  }

  get(key: string, now = Date.now()): T | undefined {
    const entry = this.entries.get(key)
    if (!entry) return undefined
    if (entry.expiresAt <= now) {
      this.entries.delete(key)
      return undefined
    }
    return entry.value
  }

  set(key: string, value: T, now = Date.now()): void {
    this.entries.delete(key)
    this.entries.set(key, { value, expiresAt: now + this.ttlMs })
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value
      if (oldest === undefined) break
      this.entries.delete(oldest)
    }
  }

  clear(): void {
    this.entries.clear()
  }
}

/**
 * Кеш одного значення з об'єднанням паралельних запитів: поки дані вантажаться, усі
 * наступні виклики чекають той самий запит замість того, щоб навантажувати базу.
 * invalidate() скидає кеш, а результат запиту, що почався до скидання, у кеш не потрапляє.
 */
export function createSingleFlightCache<T>(ttlMs: number, now: () => number = Date.now) {
  let stored: { data: T; at: number } | null = null
  let inflight: Promise<T> | null = null
  let generation = 0

  return {
    async get(loader: () => Promise<T>): Promise<T> {
      if (stored && now() - stored.at < ttlMs) return stored.data
      if (inflight) return inflight
      const startedAt = generation
      const request = loader()
        .then((data) => {
          if (startedAt === generation) stored = { data, at: now() }
          return data
        })
        .finally(() => {
          if (inflight === request) inflight = null
        })
      inflight = request
      return request
    },
    invalidate(): void {
      generation += 1
      stored = null
      inflight = null
    },
  }
}
