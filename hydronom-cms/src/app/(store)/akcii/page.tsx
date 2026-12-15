import type { Metadata } from 'next'
import Link from 'next/link'
import { Breadcrumbs } from '@/components/store/Breadcrumbs'
import { CatalogInteractiveSection } from '@/components/store/CatalogInteractive'
import { getStorefrontCatalogData } from '@/lib/catalog-queries'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Акції та знижки',
  description: 'Товари Hydronom зі зниженою ціною: сантехніка, опалення, насоси та інженерні системи.',
}

export default async function PromotionsPage() {
  const { products } = await getStorefrontCatalogData()
  const onSale = products.filter((product) => product.oldPrice !== null && product.oldPrice > product.price)
  const brands = Array.from(new Set(onSale.map((product) => product.brandTitle)))
    .sort((a, b) => a.localeCompare(b, 'uk'))

  return (
    <div className="pt-8">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        <Breadcrumbs items={[{ label: 'Акції' }]} />
        <h1 className="mt-4 font-display font-semibold text-3xl text-[#14293D]">Акції</h1>
        <p className="mt-2 text-sm text-[#737B75]">Товари зі зниженою ціною.</p>
        {onSale.length === 0 && (
          <div className="mt-8 rounded-[8px] bg-white border border-[#ECEBEB] p-10 text-center space-y-2">
            <p className="font-medium">Зараз акційних пропозицій немає</p>
            <Link href="/katalog" className="text-sm text-[#3C7BA3] hover:underline">Перейти до каталогу →</Link>
          </div>
        )}
      </div>
      {onSale.length > 0 && (
        <CatalogInteractiveSection products={onSale} categories={[]} brands={brands} useSpecFacets={false} />
      )}
    </div>
  )
}
