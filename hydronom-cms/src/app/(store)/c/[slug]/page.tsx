import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'
import { Breadcrumbs } from '@/components/store/Breadcrumbs'
import { CatalogInteractiveSection } from '@/components/store/CatalogInteractive'
import { CategoryTiles } from '@/components/store/CategoryTiles'
import { getCategoryPageData } from '@/lib/catalog-queries'
import { getStorePageUrl } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const data = await getCategoryPageData(slug)
  if (!data) return { title: 'Категорію не знайдено' }
  const { node } = data

  return {
    title: `${node.title} — купити в Чернівцях та з доставкою по Україні`,
    description:
      node.description ||
      `${node.title} у каталозі Hydronom. Перегляньте моделі, ціни й наявність у Чернівцях та з доставкою по Україні.`,
    alternates: { canonical: getStorePageUrl('/c/', node.slug) },
  }
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params
  const data = await getCategoryPageData(slug)
  if (!data) notFound()
  const { node, trail, products } = data

  const hasChildren = node.children.length > 0
  // Власник міг прив'язати товари прямо до розділу: показуємо їх під плитками підкатегорій.
  const listedProducts = hasChildren ? products.filter((product) => product.categorySlug === node.slug) : products
  const listedBrands = Array.from(new Set(listedProducts.map((product) => product.brandTitle)))
    .sort((a, b) => a.localeCompare(b, 'uk'))
  const parent = trail.length > 1 ? trail[trail.length - 2] : null

  return (
    <div className="pt-8">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12">
        <Breadcrumbs
          items={trail.map((item) => ({ label: item.title, href: `/c/${item.slug}` }))}
        />

        <h1 className="mt-4 font-display font-semibold text-3xl text-[#14293D]">{node.title}</h1>
        <p className="mt-2 max-w-3xl text-sm text-[#737B75]">
          {node.description || `${node.title} в каталозі Hydronom. Перегляньте моделі, ціни й наявність.`}
        </p>
        <p className="mt-1 text-xs text-[#737B75]">{node.count} товарів</p>

        {hasChildren && (
          <div className="mt-8">
            <h2 className="sr-only">Підкатегорії</h2>
            <CategoryTiles nodes={node.children} columns="lg:grid-cols-4" showCount />
          </div>
        )}

        {parent && parent.children.length > 1 && (
          <nav aria-label="Інші категорії розділу" className="mt-6 flex flex-wrap gap-2">
            {parent.children.map((sibling) => (
              <Link
                key={sibling.slug}
                href={`/c/${sibling.slug}`}
                aria-current={sibling.slug === node.slug ? 'page' : undefined}
                className={`px-4 py-2 rounded-[8px] border text-sm ${
                  sibling.slug === node.slug
                    ? 'bg-[#14293D] border-[#14293D] text-white'
                    : 'bg-white border-[#ECEBEB] text-[#14293D] hover:border-[#14293D]'
                }`}
              >
                {sibling.title}
              </Link>
            ))}
          </nav>
        )}
      </div>

      {listedProducts.length > 0 && (
        <CatalogInteractiveSection
          products={listedProducts}
          categories={[]}
          brands={listedBrands}
          initialCategorySlug={node.slug}
          filterSpecs={node.filterSpecs}
        />
      )}
    </div>
  )
}
