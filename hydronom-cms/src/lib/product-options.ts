export const faucetMountLabels = {
  deck: 'На поверхню',
  wall: 'Настінний',
  concealed: 'Прихований',
  floor: 'Підлоговий',
} as const

export function getFaucetMount(category: string, value: unknown, fallback: string) {
  if (category === 'zmishuvachi' && typeof value === 'string' && Object.hasOwn(faucetMountLabels, value)) {
    return faucetMountLabels[value as keyof typeof faucetMountLabels]
  }
  return fallback
}

export interface PurchaseOption {
  sku: string
  variantSku?: string
  finish: string
  price: number
  stock: number | null
  available: boolean
}

export function getPurchaseOptions(product: {
  sku?: unknown
  price?: unknown
  inStock?: unknown
  stock?: unknown
  colors?: unknown
  variants?: unknown
}): PurchaseOption[] {
  if (Array.isArray(product.variants) && product.variants.length > 0) {
    return product.variants.map(({ sku, finish, price, stock }) => ({
      sku, variantSku: sku, finish, price, stock, available: stock > 0,
    }))
  }

  const finishes: string[] = Array.isArray(product.colors)
    ? Array.from(new Set(product.colors.map((color) => String(color?.name ?? '').trim()).filter(Boolean)))
    : []
  return (finishes.length ? finishes : ['']).map((finish) => ({
    sku: String(product.sku ?? ''),
    finish,
    price: Number(product.price ?? 0),
    stock: typeof product.stock === 'number' ? product.stock : null,
    available: typeof product.stock === 'number' ? product.stock > 0 : Boolean(product.inStock),
  }))
}

export function resolvePurchase(options: PurchaseOption[], variantSku?: string, finish?: string) {
  if (variantSku) return options.find((option) => option.variantSku === variantSku)
  if (options.some((option) => option.variantSku)) return undefined
  return options.find((option) => option.finish === finish) ?? options[0]
}