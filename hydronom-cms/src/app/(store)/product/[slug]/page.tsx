import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'
import { ProductCard } from '@/components/store/CatalogInteractive'
import { ProductDetailActions } from '@/components/store/ProductDetailActions'
import { getProductBySlug } from '@/lib/catalog-queries'
import { formatUah, getStorePageUrl, STORE_INFO } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

type Props = {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const { product } = await getProductBySlug(slug)
  if (!product) {
    return { title: 'Товар не знайдено' }
  }

  return {
    title: `${product.title} (${product.sku}) — купити за ${formatUah(product.price)}`,
    description:
      product.description ||
      `Купити ${product.title} (${product.brandTitle}) в інтернет-магазині сантехніки Hydronom (Чернівці, доставка Новою Поштою по Україні).`,
    alternates: { canonical: getStorePageUrl('/product/', product.slug) },
    openGraph: {
      url: getStorePageUrl('/product/', product.slug),
      title: `${product.title} | Hydronom`,
      description: product.description,
      images: [new URL(product.imageUrl, getStorePageUrl('/product/', product.slug)).href],
    },
  }
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params
  const { product, related } = await getProductBySlug(slug)
  if (!product) notFound()

  const productUrl = getStorePageUrl('/product/', product.slug)

  // Schema.org Product JSON-LD для Google Пошуку та Google Shopping
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    sku: product.sku,
    image: new URL(product.imageUrl, productUrl).href,
    description: product.description,
    brand: {
      '@type': 'Brand',
      name: product.brandTitle,
    },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'UAH',
      price: product.price,
      availability: product.inStock
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      seller: {
        '@type': 'Organization',
        name: 'Hydronom',
      },
    },
  }

  const allSpecs = [
    { key: 'Артикул виробника', value: product.sku },
    { key: 'Бренд', value: product.brandTitle },
    { key: 'Категорія', value: product.categoryTitle },
    { key: 'Матеріал', value: product.material },
    { key: 'Тип монтажу', value: product.mount },
    { key: 'Гарантія', value: product.warranty },
    ...product.specifications,
  ]

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-8 md:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      {/* Хлібні крихти */}
      <nav aria-label="Навігаційний шлях" className="text-xs text-[#737B75] flex flex-wrap items-center gap-2 mb-6">
        <Link href="/" className="hover:text-[#292E2B]">
          Головна
        </Link>
        <span>/</span>
        <Link href={`/c/${product.categorySlug}`} className="hover:text-[#292E2B]">
          {product.categoryTitle}
        </Link>
        <span>/</span>
        <span className="text-[#292E2B] font-medium">{product.title}</span>
      </nav>

      {/* Основна картка товару */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-6 rounded-[12px] bg-[#FFFFFF] border border-[#ECEBEB] p-8 sm:p-12 flex items-center justify-center aspect-square">
          <img
            src={product.imageUrl}
            alt={product.title}
            className="w-4/5 h-4/5 object-contain"
          />
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="px-2.5 py-1 rounded-[4px] bg-[#FFFFFF] border border-[#ECEBEB] font-medium text-[#292E2B]">
                {product.brandTitle}
              </span>
              <span className="text-[#737B75] font-mono">Артикул: {product.sku}</span>
              <span
                className={`font-medium ${
                  product.inStock ? 'text-[#7F9083]' : 'text-[#737B75]'
                }`}
              >
                {product.inStock ? '● В наявності' : '○ Під замовлення'}
              </span>
            </div>

            <h1 className="font-display font-semibold text-2xl sm:text-3xl text-[#292E2B]">
              {product.title}
            </h1>
          </div>

          {product.description && (
            <p className="text-sm sm:text-base text-[#737B75] leading-relaxed">
              {product.description}
            </p>
          )}

          <ProductDetailActions product={product} />

          {/* Таблиця технічних характеристик */}
          <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-5 space-y-3">
            <h2 className="font-display font-medium text-base text-[#292E2B]">
              Технічні характеристики
            </h2>
            <dl className="divide-y divide-[#ECEBEB] text-xs sm:text-sm">
              {allSpecs.map((spec) => (
                <div key={spec.key} className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#737B75]">{spec.key}</dt>
                  <dd className="font-medium text-[#292E2B] text-right">{spec.value}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-[8px] bg-[#ECEBEB]/55 p-4 text-xs text-[#737B75] space-y-1">
            <p>
              <strong className="text-[#292E2B]">Шоурум у Чернівцях:</strong> {STORE_INFO.address} (
              {STORE_INFO.schedule})
            </p>
            <p>
              <strong className="text-[#292E2B]">Доставка по Україні:</strong> Нова Пошта (відділення,
              поштомат, кур&apos;єр) з перевіркою перед відправкою.
            </p>
          </div>
        </div>
      </div>

      {/* Схожі / Сумісні товари (Cross-sell) */}
      {related.length > 0 && (
        <section className="mt-16 pt-12 border-t border-[#ECEBEB]">
          <h2 className="font-display font-medium text-2xl text-[#292E2B] mb-6">
            З цим товаром також обирають
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {related.map((item) => (
              <ProductCard key={item.sku} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
