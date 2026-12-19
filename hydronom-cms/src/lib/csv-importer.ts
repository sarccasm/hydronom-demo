import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Payload } from 'payload'
import { parseCsvProducts, splitCategoryPath, type ProvidedField } from './csv-parser.ts'
import { KNOWN_BRANDS } from './known-brands.ts'
import { slugifyUa } from './slugify.ts'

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
  // Бренди читаємо до розбору файлу: у звіті 1С бренд стоїть наприкінці назви товару
  const existingBrands = await payload.find({
    collection: 'brands',
    limit: 500,
    pagination: false,
    overrideAccess: true,
  })
  const rows = parseCsvProducts(csvText, {
    knownBrands: [...KNOWN_BRANDS, ...existingBrands.docs.map((brand) => String(brand.title))],
  })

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
  const categoriesWithParent = new Set<number | string>()
  // Нові категорії йдуть у порядку появи в файлі: так власник керує порядком розділів на сайті.
  let sortCursor = 0
  for (const cat of existingCats.docs) {
    if (typeof cat.sortOrder === 'number') sortCursor = Math.max(sortCursor, cat.sortOrder)
  }
  for (const cat of existingCats.docs) {
    categoryIdCache.set(String(cat.title).toLowerCase(), cat.id)
    const parent = cat.parent
    if (parent !== null && parent !== undefined) categoriesWithParent.add(cat.id)
  }

  for (const br of existingBrands.docs) {
    brandIdCache.set(String(br.title).toLowerCase(), br.id)
  }

  const attachParent = async (id: number | string, parentId: number | string | null) => {
    if (parentId === null || parentId === id || categoriesWithParent.has(id)) return
    await payload.update({
      collection: 'categories',
      id,
      overrideAccess: true,
      data: { parent: parentId as number },
    })
    categoriesWithParent.add(id)
  }

  const ensureCategory = async (
    title: string,
    parentId: number | string | null,
  ): Promise<number | string> => {
    const key = title.trim().toLowerCase()
    const cached = categoryIdCache.get(key)
    if (cached !== undefined) {
      await attachParent(cached, parentId)
      return cached
    }

    const slug = slugifyUa(title)
    const bySlug = await payload.find({
      collection: 'categories',
      where: { slug: { equals: slug } },
      limit: 1,
      overrideAccess: true,
    })
    if (bySlug.docs[0]) {
      categoryIdCache.set(key, bySlug.docs[0].id)
      await attachParent(bySlug.docs[0].id, parentId)
      return bySlug.docs[0].id
    }

    const doc = await payload.create({
      collection: 'categories',
      overrideAccess: true,
      data: {
        title: title.trim(),
        slug,
        sortOrder: (sortCursor += 10),
        ...(parentId !== null ? { parent: parentId as number } : {}),
      },
    })
    categoriesCreated++
    categoryIdCache.set(key, doc.id)
    if (parentId !== null) categoriesWithParent.add(doc.id)
    return doc.id
  }

  /** «Опалення > Котли»: створює розділ і підкатегорію; повертає id найглибшої. */
  const ensureCategoryPath = async (rawPath: string): Promise<number | string> => {
    const parts = splitCategoryPath(rawPath)
    let parentId: number | string | null = null
    for (const part of parts.length ? parts : ['Каталог']) {
      parentId = await ensureCategory(part, parentId)
    }
    return parentId as number | string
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

    const existingProd = await payload.find({
      collection: 'products',
      where: { sku: { equals: item.sku } },
      limit: 1,
      overrideAccess: true,
    })

    const baseData = {
      sku: item.sku,
      title: item.title,
      slug: slugifyUa(`${item.title}-${item.sku}`),
      price: item.price,
      ...(item.oldPrice !== undefined ? { oldPrice: item.oldPrice } : {}),
      ...(item.stock !== undefined ? { stock: item.stock } : {}),
    }

    if (existingProd.docs[0]) {
      // Існуючий товар оновлюємо лише полями, які є у файлі: так прайс з назвою і ціною
      // (наприклад, звіт 1С) не затирає фото, опис, колір чи категорію, які власник уже заповнив.
      const has = (field: ProvidedField) => item.provided.has(field)
      const categoryId = has('category') ? await ensureCategoryPath(item.category) : undefined
      const brandId = has('brand') ? await ensureBrand(item.brand) : undefined
      await payload.update({
        collection: 'products',
        id: existingProd.docs[0].id,
        overrideAccess: true,
        data: {
          ...baseData,
          ...(has('inStock') || has('stock') ? { inStock: item.inStock } : {}),
          ...(categoryId !== undefined ? { category: categoryId as number } : {}),
          ...(brandId !== undefined ? { brand: brandId as number } : {}),
          ...(has('material') ? { material: item.material } : {}),
          ...(has('mount') ? { mount: item.mount } : {}),
          ...(has('warranty') ? { warranty: item.warranty } : {}),
          ...(has('imageUrl') ? { imageUrl: item.imageUrl } : {}),
          ...(has('description') ? { description: item.description } : {}),
          ...(has('colors') ? { colors: item.colors.map((name) => ({ name })) } : {}),
          ...(has('specs') ? { specifications: item.extraSpecs } : {}),
        },
      })
      updated++
    } else {
      const categoryId = await ensureCategoryPath(item.category)
      const brandId = await ensureBrand(item.brand)
      await payload.create({
        collection: 'products',
        overrideAccess: true,
        data: {
          ...baseData,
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
        },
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
