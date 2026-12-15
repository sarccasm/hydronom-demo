import type { Metadata } from 'next'
import Link from 'next/link'
import { Breadcrumbs } from '@/components/store/Breadcrumbs'
import { getStorefrontCatalogData } from '@/lib/catalog-queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Бренди',
  description: 'Виробники, товари яких представлені в каталозі Hydronom.',
}

export default async function BrandsPage() {
  const { products } = await getStorefrontCatalogData()
  const byBrand = new Map<string, { title: string; count: number }>()
  for (const product of products) {
    const entry = byBrand.get(product.brandSlug) ?? { title: product.brandTitle, count: 0 }
    entry.count += 1
    byBrand.set(product.brandSlug, entry)
  }
  const brands = Array.from(byBrand, ([slug, value]) => ({ slug, ...value }))
    .sort((a, b) => a.title.localeCompare(b.title, 'uk'))

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-8">
      <Breadcrumbs items={[{ label: 'Бренди' }]} />
      <h1 className="mt-4 font-display font-semibold text-3xl text-[#14293D]">Бренди</h1>
      <ul className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {brands.map((brand) => (
          <li key={brand.slug}>
            <Link
              href={`/brendy/${encodeURIComponent(brand.slug)}`}
              className="block rounded-[8px] bg-white border border-[#ECEBEB] hover:border-[#3C7BA3] px-4 py-6 text-center transition-colors"
            >
              <span className="block font-display font-semibold text-[#14293D]">{brand.title}</span>
              <span className="block mt-1 text-xs text-[#737B75]">{brand.count} товарів</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
