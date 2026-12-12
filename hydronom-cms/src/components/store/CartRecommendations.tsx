'use client'

import Link from 'next/link'
import { useState } from 'react'
import { getCartRecommendations } from '@/lib/cart-recommendations'
import type { StorefrontProduct } from '@/lib/catalog-queries'
import { formatUah } from '@/lib/store-config'
import { useStore } from './StoreContext'

export function CartRecommendations({ products }: { products: StorefrontProduct[] }) {
  const { cart } = useStore()
  const recommendations = getCartRecommendations(products, cart)
  if (!recommendations.length) return null

  return (
    <section aria-labelledby="cart-recommendations" className="space-y-3 border-t border-[#ECEBEB] pt-4">
      <h4 id="cart-recommendations" className="font-display text-sm font-semibold">Доповніть замовлення</h4>
      {recommendations.map(({ product, source }) => (
        <CartRecommendation key={product.sku} product={product} source={source} />
      ))}
    </section>
  )
}

function CartRecommendation({ product, source }: { product: StorefrontProduct; source: StorefrontProduct }) {
  const { addToCart, closeCart } = useStore()
  const options = product.purchaseOptions.filter((option) => option.available)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const selected = options[selectedIndex] ?? options[0]
  if (!selected) return null

  return (
    <article className="flex items-start gap-3 rounded-[8px] border border-[#ECEBEB] p-3">
      <img src={product.imageUrl} alt="" loading="lazy" className="size-14 shrink-0 rounded object-contain" />
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <p className="text-xs text-[#737B75]">До товару «{source.title}»</p>
          <Link
            href={`/product/${product.slug}`}
            onClick={closeCart}
            className="block break-words text-sm font-medium underline-offset-2 hover:underline"
          >
            {product.title}
          </Link>
        </div>
        {options.length > 1 && (
          <label className="block text-xs text-[#737B75]">
            Варіант для товару «{product.title}»
            <select
              value={options.indexOf(selected)}
              onChange={(event) => setSelectedIndex(Number(event.target.value))}
              className="mt-1 w-full rounded border border-[#ECEBEB] bg-white p-2 text-[#292E2B]"
            >
              {options.map((option, index) => (
                <option key={option.variantSku ?? option.finish} value={index}>
                  {[option.finish, option.variantSku, formatUah(option.price)].filter(Boolean).join(' · ')}
                </option>
              ))}
            </select>
          </label>
        )}
        {options.length === 1 && selected.finish && (
          <p className="text-xs text-[#737B75]">{selected.finish}</p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">{formatUah(selected.price)}</span>
          <button
            type="button"
            aria-label={`Додати до кошика: ${product.title}`}
            onClick={() => addToCart({
              sku: product.sku,
              slug: product.slug,
              title: product.title,
              imageUrl: product.imageUrl,
              variantSku: selected.variantSku,
              price: selected.price,
              stock: selected.stock,
              color: selected.finish,
            })}
            className="rounded bg-[#292E2B] px-3 py-2 text-xs font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            Додати
          </button>
        </div>
      </div>
    </article>
  )
}
