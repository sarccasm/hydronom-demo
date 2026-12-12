import type { StorefrontProduct } from './catalog-queries'

type RelatedProduct = Pick<StorefrontProduct, 'id' | 'sku' | 'inStock' | 'relatedProductIds'>

export function getCartRecommendations<Product extends RelatedProduct>(
  products: Product[],
  cart: ReadonlyArray<{ sku: string }>,
): Array<{ product: Product; source: Product }> {
  const byId = new Map(products.map((product) => [String(product.id), product]))
  const bySku = new Map(products.map((product) => [product.sku, product]))
  const excluded = new Set(cart.map((item) => item.sku))
  const recommendations: Array<{ product: Product; source: Product }> = []

  for (const item of cart) {
    const source = bySku.get(item.sku)
    if (!source) continue
    for (const id of source.relatedProductIds) {
      const product = byId.get(String(id))
      if (!product?.inStock || excluded.has(product.sku)) continue
      recommendations.push({ product, source })
      excluded.add(product.sku)
      if (recommendations.length === 3) return recommendations
    }
  }

  return recommendations
}
