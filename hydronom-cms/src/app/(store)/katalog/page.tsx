import type { Metadata } from 'next'
import { Breadcrumbs } from '@/components/store/Breadcrumbs'
import { CategoryTiles } from '@/components/store/CategoryTiles'
import { getStorefrontCatalogData } from '@/lib/catalog-queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Каталог товарів',
  description:
    'Каталог Hydronom: сантехніка, опалення, водопостачання, каналізація, тепла підлога, насоси, водоочищення та автоматика.',
}

export default async function CatalogHubPage() {
  const { categoryTree } = await getStorefrontCatalogData()
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 pt-8">
      <Breadcrumbs items={[{ label: 'Каталог товарів' }]} />
      <h1 className="mt-4 font-display font-semibold text-3xl text-[#14293D]">Каталог товарів</h1>
      <div className="mt-8">
        <CategoryTiles nodes={categoryTree} columns="lg:grid-cols-4" showCount />
      </div>
    </div>
  )
}
