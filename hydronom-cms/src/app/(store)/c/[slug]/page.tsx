import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'
import { CatalogInteractiveSection } from '@/components/store/CatalogInteractive'
import { getCategoryBySlug, getCategoryProducts } from '@/lib/catalog-queries'
import { getStorePageUrl } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const cat = await getCategoryBySlug(slug)
  if (!cat) return { title: 'Категорію не знайдено' }

  return {
    title: `${cat.title} — купити в Чернівцях та з доставкою по Україні`,
    description: cat.description || `${cat.title} у каталозі Hydronom. Перегляньте моделі, ціни й наявність у Чернівцях та з доставкою по Україні.`,
    alternates: { canonical: getStorePageUrl('/c/', cat.slug) },
  }
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params
  const currentCat = await getCategoryBySlug(slug)
  if (!currentCat) notFound()
  const { products, brands } = await getCategoryProducts(currentCat.id)

  return (
    <div className="pt-8">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12">
        <nav aria-label="Навігаційний шлях" className="text-xs text-[#737B75] flex items-center gap-2 mb-4">
          <Link href="/" className="hover:text-[#292E2B]">
            Головна
          </Link>
          <span>/</span>
          <span className="text-[#292E2B] font-medium">{currentCat.title}</span>
        </nav>

        <h1 className="font-display font-semibold text-3xl text-[#292E2B]">{currentCat.title}</h1>
        <p className="mt-2 max-w-3xl text-sm text-[#737B75]">
          {currentCat.description ||
            `${currentCat.title} в каталозі Hydronom. Перегляньте моделі, ціни й наявність.`}
        </p>
      </div>

      <CatalogInteractiveSection
        products={products}
        categories={[]}
        brands={brands}
        initialCategorySlug={slug}
      />
    </div>
  )
}
