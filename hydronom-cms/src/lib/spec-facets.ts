/**
 * Фільтри за характеристиками товарів. Набір фільтрів свій у кожної категорії:
 * або його задає власник у категорії (filterSpecs), або він підбирається автоматично
 * з характеристик товарів, які є в цій категорії.
 */

export interface SpecEntry {
  key: string
  value: string
}

export interface SpecFacetValue {
  value: string
  count: number
}

export interface SpecFacet {
  /** Нормалізований ключ для стану фільтра. */
  key: string
  label: string
  values: SpecFacetValue[]
}

export type SpecSelection = Record<string, string[]>

interface WithSpecs {
  specifications: SpecEntry[]
}

/** Ці характеристики вже мають окремі фільтри або показуються в картці. */
const RESERVED_KEYS = new Set([
  'артикул', 'артикул виробника', 'бренд', 'виробник', 'категорія', 'гарантія',
  'матеріал', 'тип монтажу', 'монтаж', 'покриття', 'колір', 'кольори', 'опис', 'фото',
])

export function normalizeSpecKey(key: string): string {
  return key.trim().toLocaleLowerCase('uk').replace(/\s+/g, ' ')
}

const collator = new Intl.Collator('uk', { numeric: true })

export function buildSpecFacets(
  products: WithSpecs[],
  configuredKeys: string[] = [],
  options: { maxFacets?: number; maxValues?: number } = {},
): SpecFacet[] {
  const maxFacets = options.maxFacets ?? 6
  const maxValues = options.maxValues ?? 12

  const stats = new Map<string, { label: string; values: Map<string, number>; products: number }>()
  for (const product of products) {
    const seen = new Set<string>()
    for (const { key, value } of product.specifications) {
      const normalized = normalizeSpecKey(key)
      const cleanValue = value.trim()
      if (!normalized || !cleanValue) continue
      let entry = stats.get(normalized)
      if (!entry) {
        entry = { label: key.trim().replace(/\s+/g, ' '), values: new Map(), products: 0 }
        stats.set(normalized, entry)
      }
      if (!seen.has(normalized)) {
        seen.add(normalized)
        entry.products += 1
        entry.values.set(cleanValue, (entry.values.get(cleanValue) ?? 0) + 1)
      }
    }
  }

  const toFacet = (key: string): SpecFacet | null => {
    const entry = stats.get(key)
    if (!entry || entry.values.size === 0) return null
    const values = Array.from(entry.values, ([value, count]) => ({ value, count }))
      .sort((a, b) => collator.compare(a.value, b.value))
    return { key, label: entry.label, values }
  }

  const configured = configuredKeys.map(normalizeSpecKey).filter(Boolean)
  if (configured.length) {
    return Array.from(new Set(configured))
      .map(toFacet)
      .filter((facet): facet is SpecFacet => Boolean(facet))
  }

  return Array.from(stats.entries())
    .filter(([key, entry]) =>
      !RESERVED_KEYS.has(key) && entry.products >= 2 && entry.values.size >= 2 && entry.values.size <= maxValues)
    .sort(([, a], [, b]) => b.products - a.products || collator.compare(a.label, b.label))
    .slice(0, maxFacets)
    .map(([key]) => toFacet(key))
    .filter((facet): facet is SpecFacet => Boolean(facet))
}

export function matchesSpecSelection(product: WithSpecs, selection: SpecSelection): boolean {
  return Object.entries(selection).every(([key, values]) => {
    if (!values.length) return true
    return product.specifications.some(
      (spec) => normalizeSpecKey(spec.key) === key && values.includes(spec.value.trim()),
    )
  })
}
