import type { StorefrontProduct } from './catalog-queries'

/** Мінімум полів товару для підказок: так бібліотеку просто перевіряти тестами. */
export type SuggestProduct = Pick<
  StorefrontProduct,
  'sku' | 'slug' | 'title' | 'brandTitle' | 'categoryTitle' | 'description' | 'imageUrl' | 'inStock' | 'purchaseOptions'
>

export type SuggestCategory = { title: string; slug: string; children?: SuggestCategory[] }

const normalize = (value: string) => value.trim().toLocaleLowerCase('uk').replace(/[«»"'`’]/g, '')
const words = (value: string) => normalize(value).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
const compact = (value: string) => normalize(value).replace(/[^\p{L}\p{N}]+/gu, '')

/**
 * Оцінка збігу товару із запитом. 0 означає «не підходить»: кожне слово запиту має щось знайти.
 * Початок слова в назві важить найбільше, тому «ко» спершу показує «Котел», а не слова з «ко» всередині.
 */
export function scoreProduct(product: SuggestProduct, query: string): number {
  const terms = words(query)
  if (!terms.length) return 0
  const titleWords = words(product.title)
  const brandWords = words(product.brandTitle)
  const categoryWords = words(product.categoryTitle)
  const title = normalize(product.title)
  const sku = compact(product.sku)
  const description = normalize(product.description ?? '')

  let total = 0
  for (const term of terms) {
    let best = 0
    const titleIndex = titleWords.findIndex((word) => word.startsWith(term))
    if (titleIndex >= 0) best = Math.max(best, titleIndex === 0 ? 13 : 10)
    if (brandWords.some((word) => word.startsWith(term))) best = Math.max(best, 8)
    if (compact(term).length >= 2 && sku.includes(compact(term))) best = Math.max(best, 9)
    if (categoryWords.some((word) => word.startsWith(term))) best = Math.max(best, 4)
    if (term.length >= 2 && title.includes(term)) best = Math.max(best, 3)
    if (term.length >= 3 && description.includes(term)) best = Math.max(best, 1)
    if (!best) return 0
    total += best
  }
  return total
}

export function suggestProducts<Product extends SuggestProduct>(products: Product[], query: string, limit = 6): Product[] {
  if (!words(query).length) return []
  return products
    .map((product) => ({ product, score: scoreProduct(product, query) }))
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.product.inStock) - Number(a.product.inStock) ||
        a.product.title.localeCompare(b.product.title, 'uk'),
    )
    .slice(0, limit)
    .map((entry) => entry.product)
}

/** Категорії, у назві яких слово починається з першого слова запиту («ко» знаходить «Котли»). */
export function suggestCategories(tree: SuggestCategory[], query: string, limit = 3): SuggestCategory[] {
  const terms = words(query)
  if (!terms.length) return []
  const flat: SuggestCategory[] = []
  const walk = (nodes: SuggestCategory[]) => nodes.forEach((node) => { flat.push(node); walk(node.children ?? []) })
  walk(tree)
  return flat
    .filter((category) => {
      const titleWords = words(category.title)
      return terms.every((term) => titleWords.some((word) => word.startsWith(term)))
    })
    .slice(0, limit)
}

/** Найнижча ціна серед доступних варіантів (або серед усіх, якщо нічого немає в наявності). */
export function startingPrice(product: Pick<SuggestProduct, 'purchaseOptions'>): number {
  const options = product.purchaseOptions
  const available = options.filter((option) => option.available)
  return Math.min(...(available.length ? available : options).map((option) => option.price))
}
