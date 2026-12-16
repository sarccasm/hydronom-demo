import { APIError, type Payload, type PayloadRequest } from 'payload'

export interface StockItem {
  productSku?: unknown
  quantity?: unknown
}

/** Сумує кількість по артикулах варіантів (одна позиція може повторюватись). */
export function aggregateItemQuantities(items: readonly StockItem[] | null | undefined): Map<string, number> {
  const totals = new Map<string, number>()
  for (const item of items ?? []) {
    const sku = typeof item.productSku === 'string' ? item.productSku.trim() : ''
    const qty = Number(item.quantity)
    if (!sku || !Number.isInteger(qty) || qty < 1) continue
    totals.set(sku, (totals.get(sku) ?? 0) + qty)
  }
  return totals
}

/** Повертає на склад залишки товарів і варіантів, що були списані при оформленні. Повертає кількість оновлених товарів. */
export async function releaseOrderStock(
  payload: Payload,
  items: readonly StockItem[] | null | undefined,
  req?: Partial<PayloadRequest>,
): Promise<number> {
  const quantities = aggregateItemQuantities(items)
  if (quantities.size === 0) return 0

  const found = await payload.find({
    collection: 'products',
    where: {
      or: [
        { sku: { in: Array.from(quantities.keys()) } },
        { 'variants.sku': { in: Array.from(quantities.keys()) } },
      ],
    },
    limit: quantities.size,
    depth: 0,
    overrideAccess: true,
    req,
  })

  let updated = 0
  for (const product of found.docs) {
    const variants = product.variants
    if (!variants?.length) {
      const returned = quantities.get(product.sku) ?? 0
      if (typeof product.stock !== 'number' || returned === 0) continue
      await payload.update({
        collection: 'products',
        id: product.id,
        overrideAccess: true,
        req,
        data: { stock: product.stock + returned },
      })
      updated += 1
      continue
    }
    if (!variants.some((variant) => quantities.has(variant.sku))) continue
    await payload.update({
      collection: 'products',
      id: product.id,
      overrideAccess: true,
      req,
      data: {
        variants: variants.map((variant) => ({
          ...variant,
          stock: variant.stock + (quantities.get(variant.sku) ?? 0),
        })),
      },
    })
    updated += 1
  }
  return updated
}

type StockedProduct = {
  id: number | string
  title: string
  sku: string
  stock?: number | null
  variants?: Array<{ sku: string; stock: number; price: number; finish?: string }> | null
}

/** Товари, у яких є хоча б один артикул із замовлення (товар або варіант). */
async function loadProductsForSkus(
  payload: Payload,
  skus: string[],
  req?: Partial<PayloadRequest>,
): Promise<StockedProduct[]> {
  if (skus.length === 0) return []
  const found = await payload.find({
    collection: 'products',
    where: { or: [{ sku: { in: skus } }, { 'variants.sku': { in: skus } }] },
    limit: skus.length * 2 + 10,
    depth: 0,
    overrideAccess: true,
    req,
  })
  return found.docs as unknown as StockedProduct[]
}

/**
 * Перевіряє, що на складі вистачає всіх позицій. Товар без веденого залишку (поле порожнє) не перевіряється.
 * Викликається до збереження, тому помилка не залишає замовлення наполовину.
 */
export async function assertOrderStockAvailable(
  payload: Payload,
  items: readonly StockItem[] | null | undefined,
  req?: Partial<PayloadRequest>,
): Promise<void> {
  const quantities = aggregateItemQuantities(items)
  if (quantities.size === 0) return
  const products = await loadProductsForSkus(payload, Array.from(quantities.keys()), req)

  for (const [sku, qty] of quantities) {
    const product = products.find((p) => p.sku === sku || p.variants?.some((v) => v.sku === sku))
    if (!product) {
      throw new APIError(`Товар з артикулом "${sku}" не знайдено в каталозі.`, 400, null, true)
    }
    const variant = product.variants?.find((v) => v.sku === sku)
    const available = variant ? variant.stock : product.stock
    if (typeof available !== 'number') continue
    if (qty > available) {
      throw new APIError(
        `На складі недостатньо товару «${product.title}»: є ${available} шт., у замовленні ${qty} шт.`,
        400,
        null,
        true,
      )
    }
  }
}

/** Списує залишки під замовлення, створене в адмінці. Спершу перевірка, потім списання. */
export async function reserveOrderStock(
  payload: Payload,
  items: readonly StockItem[] | null | undefined,
  req?: Partial<PayloadRequest>,
): Promise<number> {
  const quantities = aggregateItemQuantities(items)
  if (quantities.size === 0) return 0
  await assertOrderStockAvailable(payload, items, req)
  const products = await loadProductsForSkus(payload, Array.from(quantities.keys()), req)

  let updated = 0
  for (const product of products) {
    const variants = product.variants
    if (variants?.length) {
      if (!variants.some((v) => quantities.has(v.sku))) continue
      await payload.update({
        collection: 'products',
        id: product.id,
        overrideAccess: true,
        req,
        data: {
          variants: variants.map((v) => ({
            ...v,
            stock: v.stock - (quantities.get(v.sku) ?? 0),
          })),
        },
      })
      updated += 1
      continue
    }
    const qty = quantities.get(product.sku) ?? 0
    if (typeof product.stock !== 'number' || qty === 0) continue
    await payload.update({
      collection: 'products',
      id: product.id,
      overrideAccess: true,
      req,
      data: { stock: product.stock - qty },
    })
    updated += 1
  }
  return updated
}
