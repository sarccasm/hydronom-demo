import type { Metadata } from 'next'
import React from 'react'
import { StoreProvider } from '@/components/store/StoreContext'
import { StoreShell } from '@/components/store/StoreShell'
import { getStorefrontCatalogData } from '@/lib/catalog-queries'

export const dynamic = 'force-dynamic'
import NotFoundPage, { metadata as notFoundMetadata } from './(store)/not-found'
import '@/app/(store)/globals.css'

export const metadata: Metadata = notFoundMetadata

export default async function RootNotFound() {
  const { products, categoryTree } = await getStorefrontCatalogData()
  return (
    <html lang="uk">
      <body className="antialiased selection:bg-[#3C7BA3]/25">
        <StoreProvider>
          <StoreShell allProducts={products} categoryTree={categoryTree}>
            <NotFoundPage />
          </StoreShell>
        </StoreProvider>
      </body>
    </html>
  )
}
