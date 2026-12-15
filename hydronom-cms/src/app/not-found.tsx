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
  const { products } = await getStorefrontCatalogData()
  return (
    <html lang="uk">
      <body className="antialiased selection:bg-[#7F9083]/25">
        <StoreProvider>
          <StoreShell allProducts={products}>
            <NotFoundPage />
          </StoreShell>
        </StoreProvider>
      </body>
    </html>
  )
}
