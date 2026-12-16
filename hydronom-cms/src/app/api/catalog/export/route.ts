import configPromise from '@payload-config'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import writeExcelFile from 'write-excel-file/node'
import { buildExportRows } from '@/lib/excel'

/** Поточний прайс в Excel: лише для власника. Кольори, фото й характеристики зберігаються у файлі. */
export async function GET() {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user || user.role !== 'owner') {
    return NextResponse.json({ ok: false, error: 'Необхідна авторизація в адмін-панелі.' }, { status: 401 })
  }

  const [products, categories] = await Promise.all([
    payload.find({ collection: 'products', depth: 1, pagination: false, sort: 'sku', overrideAccess: true }),
    payload.find({ collection: 'categories', depth: 0, pagination: false, overrideAccess: true }),
  ])
  const byId = new Map(categories.docs.map((category) => [category.id, category]))
  const categoryPath = (value: unknown) => {
    const titles: string[] = []
    let id = typeof value === 'object' && value ? (value as { id: number }).id : (value as number)
    while (byId.has(id) && titles.length < 5) {
      const category = byId.get(id)!
      titles.unshift(category.title)
      const parent = category.parent
      id = typeof parent === 'object' && parent ? parent.id : (parent as number)
    }
    return titles.join(' > ')
  }

  const rows = buildExportRows(
    products.docs.map((product) => ({
      ...product,
      category: categoryPath(product.category),
      brand: typeof product.brand === 'object' && product.brand ? product.brand.title : '',
      // У товарів із варіантами залишок ведеться по варіантах в адмінці.
      stock: product.variants?.length ? null : product.stock,
    })),
  )
  const data = rows.map((row, index) =>
    row.map((value) => {
      if (value === null || value === '') return null
      if (typeof value === 'number') return { value, type: Number }
      // Текстовий тип зберігає артикули з нулями на початку.
      return { value, type: String, ...(index === 0 ? { fontWeight: 'bold' as const } : {}) }
    }),
  )
  const file = await writeExcelFile(data).toBuffer()

  return new NextResponse(new Uint8Array(file), {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="hydronom-price-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      'Cache-Control': 'no-store',
    },
  })
}
