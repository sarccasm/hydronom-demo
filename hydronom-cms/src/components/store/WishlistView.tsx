'use client'

import Link from 'next/link'
import React from 'react'
import type { StorefrontProduct } from '@/lib/catalog-queries'
import { ProductCard } from './CatalogInteractive'
import { useStore } from './StoreContext'

export function WishlistView({ products }: { products: StorefrontProduct[] }) {
  const { wishlist } = useStore()
  const saved = products.filter((product) => wishlist.includes(product.sku))

  if (saved.length === 0) {
    return (
      <div className="rounded-[8px] bg-white border border-[#ECEBEB] p-10 text-center space-y-2">
        <p className="font-medium">У обраному поки порожньо</p>
        <p className="text-xs text-[#737B75]">Натисніть на сердечко в картці товару, щоб зберегти його тут.</p>
        <Link href="/katalog" className="inline-block text-sm text-[#3C7BA3] hover:underline">Перейти до каталогу →</Link>
      </div>
    )
  }

  return (
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
      {saved.map((product) => (
        <ProductCard key={product.sku} product={product} />
      ))}
    </div>
  )
}
