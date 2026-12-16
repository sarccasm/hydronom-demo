import type { Payload, PayloadRequest } from 'payload'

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
