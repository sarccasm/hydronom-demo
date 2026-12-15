import type { Metadata } from 'next'
import React from 'react'
import { StoreProvider } from '@/components/store/StoreContext'
import { StoreShell } from '@/components/store/StoreShell'
import { getStorefrontCatalogData } from '@/lib/catalog-queries'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'Hydronom — Простір чистих форм | Сантехніка та рішення для ванної кімнати (м. Чернівці)',
    template: '%s | Hydronom',
  },
  description:
    'Інтернет-магазин сантехніки Hydronom у Чернівцях (вул. Шухевича, 7). Змішувачі, інсталяції, унітази, душові системи, ванни та меблі з доставкою Новою Поштою по Україні.',
  icons: {
    icon: '/assets/favicon.png',
  },
}

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const { products } = await getStorefrontCatalogData()

  return (
    <html lang="uk">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Manrope:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased selection:bg-[#7F9083]/25">
        <StoreProvider>
          <StoreShell allProducts={products}>{children}</StoreShell>
        </StoreProvider>
      </body>
    </html>
  )
}
