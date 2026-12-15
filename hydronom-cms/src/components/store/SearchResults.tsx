'use client'

import React, { useEffect, useState } from 'react'
import type { StorefrontProduct } from '@/lib/catalog-queries'
import { CatalogInteractiveSection } from './CatalogInteractive'

/**
 * Результати пошуку. Запит береться з адреси сторінки на клієнті: так пошук працює і на
 * робочому сайті, і в статичній демо, де сервер не може підставити запит у сторінку.
 */
export function SearchResults({
  products,
  brands,
  serverQuery,
}: {
  products: StorefrontProduct[]
  brands: string[]
  serverQuery: string
}) {
  const [query, setQuery] = useState(serverQuery)

  useEffect(() => {
    setQuery((new URLSearchParams(window.location.search).get('q') ?? '').trim().slice(0, 100))
  }, [])

  return (
    <>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <h1 className="mt-4 font-display font-semibold text-3xl text-[#14293D]">
          {query ? `Результати пошуку: «${query}»` : 'Пошук по каталогу'}
        </h1>
      </div>
      <CatalogInteractiveSection
        key={query}
        products={products}
        categories={[]}
        brands={brands}
        initialQuery={query}
        useSpecFacets={false}
      />
    </>
  )
}
