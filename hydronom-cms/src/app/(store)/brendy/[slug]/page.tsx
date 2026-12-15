import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Breadcrumbs } from '@/components/store/Breadcrumbs'
import { CatalogInteractiveSection } from '@/components/store/CatalogInteractive'
import { getStorefrontCatalogData } from '@/lib/catalog-queries'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ slug: string }> }

async function loadBrand(slug: string) {
  const { products } = await getStorefrontCatalogData()
  const brandProducts = products.filter((product) => product.brandSlug === slug)
  return { brandProducts, title: brandProducts[0]?.brandTitle ?? '' }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const { title } = await loadBrand(slug)
  if (!title) return { title: 'Бренд не знайдено' }
  return {
    title: `${title} — товари в Чернівцях та з доставкою по Україні`,
    description: `Товари ${title} у каталозі Hydronom: ціни, наявність, доставка по Україні.`,
  }
}

export default async function BrandPage({ params }: Props) {
  const { slug } = await params
  const { brandProducts, title } = await loadBrand(slug)
  if (!brandProducts.length) notFound()

  return (
    <div className="pt-8">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12">
        <Breadcrumbs items={[{ label: 'Бренди', href: '/brendy' }, { label: title }]} />
        <h1 className="mt-4 font-display font-semibold text-3xl text-[#14293D]">{title}</h1>
        <p className="mt-1 text-xs text-[#737B75]">{brandProducts.length} товарів</p>
      </div>
      <CatalogInteractiveSection products={brandProducts} categories={[]} brands={[title]} useSpecFacets={false} />
    </div>
  )
}
