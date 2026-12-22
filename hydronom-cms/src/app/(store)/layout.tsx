import type { Metadata } from 'next'
import React from 'react'
import { StoreProvider } from '@/components/store/StoreContext'
import { StoreShell } from '@/components/store/StoreShell'
import { getStorefrontCatalogData } from '@/lib/catalog-queries'
import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'Hydronom — сантехніка, опалення та інженерні рішення в Чернівцях',
    template: '%s | Hydronom',
  },
  description:
    'Інтернет-магазин Hydronom у Чернівцях (вул. Шухевича, 7): сантехніка, опалення, водопостачання, каналізація, тепла підлога, насоси, водоочищення та автоматика з доставкою Новою Поштою по Україні.',
  icons: {
    icon: '/assets/favicon.png',
  },
  // Демонстраційну копію не індексуємо: вона не має конкурувати з робочим сайтом.
  ...(process.env.NEXT_PUBLIC_DEMO === 'true' ? { robots: { index: false, follow: false } } : {}),
}

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const { products, categoryTree } = await getStorefrontCatalogData()

  return (
    <html lang="uk">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Manrope:wght@500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased selection:bg-[#3C7BA3]/25">
        <StoreProvider>
          <StoreShell allProducts={products} categoryTree={categoryTree}>{children}</StoreShell>
        </StoreProvider>
      </body>
    </html>
  )
}
