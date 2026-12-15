import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Payload } from 'payload'
import { parseCsvProducts } from './csv-parser'
import { slugifyUa } from './slugify'

export interface CsvImportReport {
  totalRows: number
  created: number
  updated: number
  outOfStockCount: number
  categoriesCreated: number
  brandsCreated: number
}

export async function importProductsFromCsvText(
  payload: Payload,
  csvText: string,
): Promise<CsvImportReport> {
  const rows = parseCsvProducts(csvText)

  const categoryIdCache = new Map<string, number | string>()
  const brandIdCache = new Map<string, number | string>()
  let categoriesCreated = 0
  let brandsCreated = 0
  let created = 0
  let updated = 0
  let outOfStockCount = 0

  const existingCats = await payload.find({
    collection: 'categories',
    limit: 500,
    pagination: false,
    overrideAccess: true,
  })
  for (const cat of existingCats.docs) {
    categoryIdCache.set(String(cat.title).toLowerCase(), cat.id)
  }

  const existingBrands = await payload.find({
    collection: 'brands',
    limit: 500,
    pagination: false,
    overrideAccess: true,
  })
  for (const br of existingBrands.docs) {
    brandIdCache.set(String(br.title).toLowerCase(), br.id)
  }

  const ensureCategory = async (title: string, defaultImg: string): Promise<number | string> => {
    const key = title.trim().toLowerCase()
    const cached = categoryIdCache.get(key)
    if (cached !== undefined) return cached

    const slug = slugifyUa(title)
    const bySlug = await payload.find({
      collection: 'categories',
      where: { slug: { equals: slug } },
      limit: 1,
      overrideAccess: true,
    })
    if (bySlug.docs[0]) {
      categoryIdCache.set(key, bySlug.docs[0].id)
      return bySlug.docs[0].id
    }

    const doc = await payload.create({
      collection: 'categories',
      overrideAccess: true,
      data: {
        title: title.trim(),
        slug,
        imageUrl: defaultImg,
      },
    })
    categoriesCreated++
    categoryIdCache.set(key, doc.id)
    return doc.id
  }

  const ensureBrand = async (title: string): Promise<number | string> => {
    const key = title.trim().toLowerCase()
    const cached = brandIdCache.get(key)
    if (cached !== undefined) return cached

    const slug = slugifyUa(title)
    const bySlug = await payload.find({
      collection: 'brands',
      where: { slug: { equals: slug } },
      limit: 1,
      overrideAccess: true,
    })
    if (bySlug.docs[0]) {
      brandIdCache.set(key, bySlug.docs[0].id)
      return bySlug.docs[0].id
    }

    const doc = await payload.create({
      collection: 'brands',
      overrideAccess: true,
      data: {
        title: title.trim(),
        slug,
      },
    })
    brandsCreated++
    brandIdCache.set(key, doc.id)
    return doc.id
  }

  for (const item of rows) {
    if (!item.inStock) outOfStockCount++

    const categoryId = await ensureCategory(item.category, item.imageUrl)
    const brandId = await ensureBrand(item.brand)

    const existingProd = await payload.find({
      collection: 'products',
      where: { sku: { equals: item.sku } },
      limit: 1,
      overrideAccess: true,
    })

    const productData = {
      sku: item.sku,
      title: item.title,
      slug: slugifyUa(`${item.title}-${item.sku}`),
      price: item.price,
      inStock: item.inStock,
      category: categoryId as number,
      brand: brandId as number,
      material: item.material,
      mount: item.mount,
      warranty: item.warranty,
      imageUrl: item.imageUrl,
      description: item.description,
      colors: item.colors.map((name) => ({ name })),
      specifications: item.extraSpecs,
    }

    if (existingProd.docs[0]) {
      await payload.update({
        collection: 'products',
        id: existingProd.docs[0].id,
        overrideAccess: true,
        data: productData,
      })
      updated++
    } else {
      await payload.create({
        collection: 'products',
        overrideAccess: true,
        data: productData,
      })
      created++
    }
  }

  return {
    totalRows: rows.length,
    created,
    updated,
    outOfStockCount,
    categoriesCreated,
    brandsCreated,
  }
}

export async function autoSeedIfDatabaseEmpty(payload: Payload): Promise<void> {
  if (process.env.AUTO_SEED_CSV === 'false') return

  const existing = await payload.count({
    collection: 'products',
    overrideAccess: true,
  })
  if (existing.totalDocs > 0) return

  const csvRel = (process.env.PRODUCTS_CSV_PATH ?? 'data/products.csv').trim()
  const csvFullPath = path.resolve(process.cwd(), csvRel)
  if (!existsSync(csvFullPath)) return

  const rawText = readFileSync(csvFullPath, 'utf8')
  const report = await importProductsFromCsvText(payload, rawText)
  console.log(
    JSON.stringify({
      level: 'info',
      event: 'initial_csv_seeded_into_payload_sql',
      ...report,
    }),
  )
}
