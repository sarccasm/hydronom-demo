import type { StorefrontProduct } from './catalog-queries'

type Facet = { key: 'mount' | 'finish'; label: string; values: string[] }
type OptionFilters = { query: string; finishes: string[]; inStockOnly: boolean; maxPrice: number }

const normalize = (value: string) =>
  value.trim().toLocaleLowerCase('uk').replace(/\s+/g, ' ')

const compactSku = (value: string) =>
  normalize(value).replace(/[-‐‑–—_.]/g, '')

export function faucetFacets(products: StorefrontProduct[]): Facet[] {
  const facets: Facet[] = [
    { key: 'mount', label: 'Тип монтажу', values: products.map((product) => product.mount) },
    { key: 'finish', label: 'Покриття', values: products.flatMap((product) => product.colors) },
  ]
  return facets.map((facet) => ({
    ...facet,
    values: Array.from(new Set(facet.values.map((value) => value.trim())
      .filter((value) => value && value !== 'Уточнюйте')))
      .sort((a, b) => a.localeCompare(b, 'uk')),
  })).filter((facet) => facet.values.length > 0)
}

export function matchingOptions(product: StorefrontProduct, filters: OptionFilters) {
  const terms = normalize(filters.query).split(' ').filter(Boolean)
  const modelText = normalize([product.title, product.brandTitle, product.categoryTitle, product.description].join(' '))
  const modelSku = compactSku(product.sku)

  return product.purchaseOptions.filter((option) => {
    if (filters.inStockOnly && !option.available) return false
    if (option.price > filters.maxPrice) return false
    if (filters.finishes.length && !filters.finishes.includes(option.finish)) return false
    const optionSku = compactSku(option.sku)
    return terms.every((term) => {
      const skuTerm = compactSku(term)
      return modelText.includes(term) ||
        (Boolean(skuTerm) && (modelSku.includes(skuTerm) || optionSku.includes(skuTerm)))
    })
  })
}

export function comparisonRows(products: StorefrontProduct[]) {
  const standardRows = [
    { label: 'Артикул моделі', value: (p: StorefrontProduct) => p.sku },
    { label: 'Бренд', value: (p: StorefrontProduct) => p.brandTitle },
    { label: 'Категорія', value: (p: StorefrontProduct) => p.categoryTitle },
    { label: 'Матеріал', value: (p: StorefrontProduct) => p.material },
    { label: 'Тип монтажу', value: (p: StorefrontProduct) => p.mount },
    { label: 'Покриття', value: (p: StorefrontProduct) => p.colors.join(', ') },
    { label: 'Гарантія', value: (p: StorefrontProduct) => p.warranty },
  ]
  const standardKeys = new Set([
    ...standardRows.map((row) => normalize(row.label)),
    'монтаж', 'колір', 'кольори', 'артикул', 'артикул виробника',
  ])
  const labels = new Map<string, string>()
  const specifications = products.map((product) => {
    const values = new Map<string, string>()
    for (const { key, value } of product.specifications) {
      const normalizedKey = normalize(key)
      if (!normalizedKey || !value.trim() || standardKeys.has(normalizedKey)) continue
      if (!labels.has(normalizedKey)) labels.set(normalizedKey, key.trim().replace(/\s+/g, ' '))
      if (!values.has(normalizedKey)) values.set(normalizedKey, value.trim())
    }
    return values
  })

  return [
    ...standardRows.map(({ label, value }) => ({
      label,
      values: products.map((product) => value(product) || '—'),
    })),
    ...Array.from(labels, ([key, label]) => ({
      label,
      values: specifications.map((values) => values.get(key) ?? '—'),
    })),
  ]
}
