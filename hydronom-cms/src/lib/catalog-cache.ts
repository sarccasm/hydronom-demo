import { createSingleFlightCache } from './ttl-cache'

/** Скільки секунд вітрина може показувати каталог з пам'яті, не читаючи базу. */
const CATALOG_TTL_MS = 30_000

const g = globalThis as unknown as {
  __hydronomCatalogCache?: ReturnType<typeof createSingleFlightCache<unknown>>
}

/** Один спільний кеш на процес (globalThis, бо Next збирає код у кілька бандлів). */
export function catalogCache<T>(): ReturnType<typeof createSingleFlightCache<T>> {
  g.__hydronomCatalogCache ??= createSingleFlightCache<unknown>(CATALOG_TTL_MS)
  return g.__hydronomCatalogCache as ReturnType<typeof createSingleFlightCache<T>>
}

export function invalidateCatalogCache(): void {
  g.__hydronomCatalogCache?.invalidate()
}

/** Хук колекції: після будь-якої зміни товарів, категорій, брендів чи фото каталог читається з бази заново. */
export const invalidateCatalogHook = (): void => {
  invalidateCatalogCache()
}
