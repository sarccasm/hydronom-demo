import type { Metadata } from 'next'
import { Breadcrumbs } from '@/components/store/Breadcrumbs'
import { SearchResults } from '@/components/store/SearchResults'
import { getStorefrontCatalogData } from '@/lib/catalog-queries'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ q?: string | string[] }> }

export const metadata: Metadata = {
  title: 'Пошук по каталогу',
  robots: { index: false, follow: true },
}

export default async function SearchPage({ searchParams }: Props) {
  const raw = (await searchParams).q
  const query = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 100) ?? ''
  const { products, brands } = await getStorefrontCatalogData()

  return (
    <div className="pt-8">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12">
        <Breadcrumbs items={[{ label: 'Пошук' }]} />
      </div>
      <SearchResults key={query} products={products} brands={brands} serverQuery={query} />
    </div>
  )
}
