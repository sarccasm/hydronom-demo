import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'
import {
  breadcrumbTrail,
  buildCategoryTree,
  findNode,
  subtreeSlugs,
  type CategoryNode,
  type FlatCategory,
} from './category-tree'
import { catalogCache } from './catalog-cache'
import { getFaucetMount, getPurchaseOptions, type PurchaseOption } from './product-options'

export interface StorefrontProduct {
  id: string | number
  sku: string
  slug: string
  title: string
  price: number
  oldPrice: number | null
  inStock: boolean
  categoryTitle: string
  categorySlug: string
  brandTitle: string
  brandSlug: string
  material: string
  mount: string
  warranty: string
  imageUrl: string
  description: string
  colors: string[]
  purchaseOptions: PurchaseOption[]
  relatedProductIds: Array<number | string>
  specifications: Array<{ key: string; value: string }>
}

export interface StorefrontCategory {
  id: string | number
  title: string
  slug: string
  imageUrl: string
  count: number
}

function resolveImageUrl(doc: Record<string, unknown>): string {
  const uploaded = doc.uploadedImage as Record<string, unknown> | null | undefined
  if (uploaded && typeof uploaded === 'object' && typeof uploaded.url === 'string' && uploaded.url) {
    return uploaded.url
  }
  const direct = typeof doc.imageUrl === 'string' ? doc.imageUrl.trim() : ''
  if (direct.startsWith('./assets/')) return direct.replace('./assets/', '/assets/')
  return direct || '/assets/faucet-chrome.jpg'
}

export function mapPayloadProduct(doc: Record<string, unknown>): StorefrontProduct {
  const catObj =
    doc.category && typeof doc.category === 'object'
      ? (doc.category as Record<string, unknown>)
      : null
  const brandObj =
    doc.brand && typeof doc.brand === 'object' ? (doc.brand as Record<string, unknown>) : null

  const purchaseOptions = getPurchaseOptions(doc)
  const availableOptions = purchaseOptions.filter((option) => option.available)
  const pricedOptions = availableOptions.length ? availableOptions : purchaseOptions
  const categorySlug = catObj ? String(catObj.slug ?? 'kataloh') : 'kataloh'
  const colors = Array.from(new Set(purchaseOptions.map((option) => option.finish).filter(Boolean)))

  const rawSpecs = Array.isArray(doc.specifications) ? doc.specifications : []
  const specifications = rawSpecs
    .map((s) => {
      if (!s || typeof s !== 'object') return null
      const obj = s as Record<string, unknown>
      const key = String(obj.key ?? '').trim()
      const value = String(obj.value ?? '').trim()
      return key && value ? { key, value } : null
    })
    .filter((x): x is { key: string; value: string } => Boolean(x))

  return {
    id: (doc.id as string | number) ?? String(doc.sku),
    sku: String(doc.sku ?? ''),
    slug: String(doc.slug ?? ''),
    title: String(doc.title ?? ''),
    price: Math.min(...pricedOptions.map((option) => option.price)),
    oldPrice: !purchaseOptions[0].variantSku && doc.oldPrice ? Number(doc.oldPrice) : null,
    inStock: availableOptions.length > 0,
    categoryTitle: catObj ? String(catObj.title ?? 'Каталог') : 'Каталог',
    categorySlug,
    brandTitle: brandObj ? String(brandObj.title ?? 'Hydronom') : 'Hydronom',
    brandSlug: brandObj ? String(brandObj.slug ?? 'hydronom') : 'hydronom',
    material: String(doc.material ?? 'Уточнюйте'),
    mount: getFaucetMount(categorySlug, doc.faucetMount, String(doc.mount ?? 'Уточнюйте')),
    warranty: String(doc.warranty ?? 'Офіційна'),
    imageUrl: resolveImageUrl(doc),
    description: String(doc.description ?? ''),
    colors,
    purchaseOptions,
    relatedProductIds: Array.isArray(doc.relatedProducts)
      ? doc.relatedProducts.map((relation) => relation && typeof relation === 'object' ? relation.id : relation)
        .filter((id): id is number | string => typeof id === 'number' || typeof id === 'string')
      : [],
    specifications,
  }
}

/** Стара типова картинка категорії, яку Payload ставив за замовчуванням: вважаємо її порожньою. */
const LEGACY_DEFAULT_CATEGORY_IMAGE = '/assets/faucet-chrome.jpg'

function mapFlatCategory(raw: Record<string, unknown>): FlatCategory {
  const slug = String(raw.slug ?? '')
  let image = typeof raw.imageUrl === 'string' ? raw.imageUrl.trim() : ''
  if (image.startsWith('./assets/')) image = image.replace('./assets/', '/assets/')
  if (image === LEGACY_DEFAULT_CATEGORY_IMAGE) image = ''
  const parent = raw.parent
  const parentId = parent && typeof parent === 'object'
    ? ((parent as Record<string, unknown>).id as string | number)
    : ((parent as string | number | null | undefined) ?? null)
  const filterSpecs = Array.isArray(raw.filterSpecs)
    ? raw.filterSpecs
      .map((item) => (item && typeof item === 'object' ? String((item as Record<string, unknown>).key ?? '').trim() : ''))
      .filter(Boolean)
    : []
  return {
    id: (raw.id as string | number) ?? slug,
    title: String(raw.title ?? ''),
    slug,
    description: typeof raw.description === 'string' ? raw.description.trim() : '',
    imageUrl: image,
    sortOrder: typeof raw.sortOrder === 'number' ? raw.sortOrder : 100,
    parentId,
    filterSpecs,
  }
}

const loadStorefrontCatalogData = async (): Promise<{
  products: StorefrontProduct[]
  categories: StorefrontCategory[]
  categoryTree: CategoryNode[]
  brands: string[]
}> => {
  const payload = await getPayload({ config: configPromise })

  const [productsRes, catsRes] = await Promise.all([
    payload.find({
      collection: 'products',
      depth: 1,
      limit: 1000,
      sort: 'createdAt',
      overrideAccess: true,
    }),
    payload.find({
      collection: 'categories',
      depth: 0,
      limit: 500,
      sort: 'sortOrder',
      overrideAccess: true,
    }),
  ])

  const products = productsRes.docs.map((d) =>
    mapPayloadProduct(d as unknown as Record<string, unknown>),
  )

  const countBySlug = new Map<string, number>()
  const firstImgBySlug = new Map<string, string>()
  const brandSet = new Set<string>()

  for (const p of products) {
    countBySlug.set(p.categorySlug, (countBySlug.get(p.categorySlug) ?? 0) + 1)
    if (!firstImgBySlug.has(p.categorySlug)) {
      firstImgBySlug.set(p.categorySlug, p.imageUrl)
    }
    if (p.brandTitle) brandSet.add(p.brandTitle)
  }

  const flat = catsRes.docs.map((c) => mapFlatCategory(c as unknown as Record<string, unknown>))
  const categoryTree = buildCategoryTree(flat, countBySlug, firstImgBySlug)

  const categories: StorefrontCategory[] = flat.map((c) => ({
    id: c.id,
    title: c.title,
    slug: c.slug,
    imageUrl: firstImgBySlug.get(c.slug) || c.imageUrl || '/assets/category-placeholder.svg',
    count: countBySlug.get(c.slug) ?? 0,
  }))

  return {
    products,
    categories,
    categoryTree,
    brands: Array.from(brandSet).sort((a, b) => a.localeCompare(b, 'uk')),
  }
}

type StorefrontCatalogData = Awaited<ReturnType<typeof loadStorefrontCatalogData>>

/**
 * Каталог читається з бази не частіше ніж раз на 30 секунд і скидається при будь-якій зміні в адмінці.
 * Без цього кожен перегляд сторінки вантажив би всі товари з бази.
 */
export const getStorefrontCatalogData = cache(() =>
  catalogCache<StorefrontCatalogData>().get(loadStorefrontCatalogData),
)

/** Дані сторінки категорії: вузол дерева, хлібні крихти й товари з усього піддерева. */
export async function getCategoryPageData(slug: string): Promise<{
  node: CategoryNode
  trail: CategoryNode[]
  products: StorefrontProduct[]
  brands: string[]
} | null> {
  const { products, categoryTree } = await getStorefrontCatalogData()
  const node = findNode(categoryTree, slug)
  if (!node) return null
  const slugs = new Set(subtreeSlugs(node))
  const inCategory = products.filter((product) => slugs.has(product.categorySlug))
  const brands = Array.from(new Set(inCategory.map((product) => product.brandTitle)))
    .sort((a, b) => a.localeCompare(b, 'uk'))
  return { node, trail: breadcrumbTrail(categoryTree, slug), products: inCategory, brands }
}

export const getProductBySlug = cache(async (slug: string): Promise<{
  product: StorefrontProduct | null
  related: StorefrontProduct[]
}> => {
  const payload = await getPayload({ config: configPromise })

  const res = await payload.find({
    collection: 'products',
    depth: 2,
    where: { slug: { equals: slug } },
    limit: 1,
    overrideAccess: true,
  })

  const rawDoc = res.docs[0] as unknown as Record<string, unknown> | undefined
  if (!rawDoc) {
    return { product: null, related: [] }
  }

  const product = mapPayloadProduct(rawDoc)

  let related: StorefrontProduct[] = []
  if (Array.isArray(rawDoc.relatedProducts) && rawDoc.relatedProducts.length > 0) {
    related = rawDoc.relatedProducts
      .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object' && 'title' in r))
      .map((r) => mapPayloadProduct(r))
  }

  if (related.length < 4) {
    const fallback = await payload.find({
      collection: 'products',
      depth: 1,
      where: {
        id: { not_equals: rawDoc.id },
      },
      limit: 4,
      overrideAccess: true,
    })
    for (const d of fallback.docs) {
      const mapped = mapPayloadProduct(d as unknown as Record<string, unknown>)
      if (!related.some((x) => x.sku === mapped.sku)) {
        related.push(mapped)
      }
      if (related.length >= 4) break
    }
  }

  return { product, related }
})
