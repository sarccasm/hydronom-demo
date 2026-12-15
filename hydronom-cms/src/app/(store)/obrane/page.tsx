import type { Metadata } from 'next'
import { Breadcrumbs } from '@/components/store/Breadcrumbs'
import { WishlistView } from '@/components/store/WishlistView'
import { getStorefrontCatalogData } from '@/lib/catalog-queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Обране',
  robots: { index: false, follow: true },
}

export default async function WishlistPage() {
  const { products } = await getStorefrontCatalogData()
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-8">
      <Breadcrumbs items={[{ label: 'Обране' }]} />
      <h1 className="mt-4 mb-8 font-display font-semibold text-3xl text-[#14293D]">Обране</h1>
      <WishlistView products={products} />
    </div>
  )
}
