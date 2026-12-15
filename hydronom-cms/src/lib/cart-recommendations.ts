import type { StorefrontProduct } from './catalog-queries'
import { COMPLEMENTS } from './complements.ts'

type RelatedProduct = Pick<StorefrontProduct, 'id' | 'sku' | 'inStock' | 'relatedProductIds' | 'title' | 'categoryTitle'>

const MAX_RECOMMENDATIONS = 3
const same = (a: string, b: string) => a.trim().toLocaleLowerCase('uk') === b.trim().toLocaleLowerCase('uk')

/**
 * «Доповніть замовлення»: спершу товари, пов'язані вручну в адмінці, потім добавки за правилами
 * з complements.ts (до котла, наприклад, група безпеки, термостат, насос). Товари з кошика не повторюються.
 */
export function getCartRecommendations<Product extends RelatedProduct>(
  products: Product[],
  cart: ReadonlyArray<{ sku: string }>,
): Array<{ product: Product; source: Product }> {
  const byId = new Map(products.map((product) => [String(product.id), product]))
  const bySku = new Map(products.map((product) => [product.sku, product]))
  const excluded = new Set(cart.map((item) => item.sku))
  const recommendations: Array<{ product: Product; source: Product }> = []
  const sources = cart.map((item) => bySku.get(item.sku)).filter((source): source is Product => Boolean(source))

  for (const source of sources) {
    for (const id of source.relatedProductIds) {
      const product = byId.get(String(id))
      if (!product?.inStock || excluded.has(product.sku)) continue
      recommendations.push({ product, source })
      excluded.add(product.sku)
      if (recommendations.length === MAX_RECOMMENDATIONS) return recommendations
    }
  }

  // Правила добавок: по колу від кожного товару в кошику, щоб добавки були різні.
  const queues = sources.map((source) => {
    const rule = Object.entries(COMPLEMENTS).find(([title]) => same(title, source.categoryTitle))?.[1] ?? []
    return { source, rule: [...rule] }
  })
  let progressed = true
  while (progressed && recommendations.length < MAX_RECOMMENDATIONS) {
    progressed = false
    for (const queue of queues) {
      const next = queue.rule.shift()
      if (!next) continue
      progressed = true
      const [category, prefer] = next
      const candidates = products.filter(
        (product) => product.inStock && !excluded.has(product.sku) && same(product.categoryTitle, category),
      )
      const product = (prefer && candidates.find((item) => item.title.toLocaleLowerCase('uk').includes(prefer))) || candidates[0]
      if (!product) continue
      recommendations.push({ product, source: queue.source })
      excluded.add(product.sku)
      if (recommendations.length === MAX_RECOMMENDATIONS) break
    }
  }

  return recommendations
}
