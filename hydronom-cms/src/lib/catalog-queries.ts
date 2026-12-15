import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'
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

export async function getStorefrontCatalogData(): Promise<{
  products: StorefrontProduct[]
  categories: StorefrontCategory[]
  brands: string[]
}> {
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
      limit: 200,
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

  const categories: StorefrontCategory[] = catsRes.docs.map((c) => {
    const raw = c as unknown as Record<string, unknown>
    const slug = String(raw.slug ?? '')
    let img = typeof raw.imageUrl === 'string' ? raw.imageUrl : ''
    if (img.startsWith('./assets/')) img = img.replace('./assets/', '/assets/')
    return {
      id: (raw.id as string | number) ?? slug,
      title: String(raw.title ?? ''),
      slug,
      imageUrl: firstImgBySlug.get(slug) || img || '/assets/faucet-chrome.jpg',
      count: countBySlug.get(slug) ?? 0,
    }
  })

  return {
    products,
    categories,
    brands: Array.from(brandSet).sort((a, b) => a.localeCompare(b, 'uk')),
  }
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

export const getCategoryBySlug = cache(async (slug: string) => {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'categories',
    where: { slug: { equals: slug } },
    depth: 0,
    limit: 1,
    overrideAccess: false,
  })
  const category = docs[0]
  if (!category) return null

  return {
    id: category.id,
    slug,
    title: String(category.title),
    description: typeof category.description === 'string' ? category.description.trim() : '',
  }
})

export async function getCategoryProducts(categoryId: string | number) {
  const { docs } = await (await getPayload({ config: configPromise })).find({
    collection: 'products',
    where: { category: { equals: categoryId } },
    depth: 1,
    pagination: false,
    sort: 'createdAt',
    overrideAccess: false,
  })
  const products = docs.map((doc) => mapPayloadProduct(doc as unknown as Record<string, unknown>))
  const brands = Array.from(new Set(products.map((product) => product.brandTitle)))
    .sort((a, b) => a.localeCompare(b, 'uk'))

  return { products, brands }
}