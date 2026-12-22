import { Headset, ShieldCheck, Store, Truck, Users } from 'lucide-react'
import Link from 'next/link'
import React from 'react'
import { ProductCard } from '@/components/store/CatalogInteractive'
import { CategoryTiles } from '@/components/store/CategoryTiles'
import { HeroSlider, type HeroSlide } from '@/components/store/HeroSlider'
import { getStorefrontCatalogData } from '@/lib/catalog-queries'
import { STORE_INFO } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

const HERO_SLIDES: HeroSlide[] = [
  {
    title: 'Сучасні рішення для вашого дому',
    text: 'Сантехніка, опалення та інженерні системи від провідних європейських брендів.',
    href: '/katalog',
    cta: 'Перейти до каталогу',
    image: '/assets/hero-bathroom.jpg',
  },
  {
    title: 'Опалення та гаряча вода',
    text: 'Котли, радіатори, бойлери й арматура для надійного тепла в будинку.',
    href: '/c/opalennya',
    cta: 'Обрати обладнання',
    image: '/assets/hero-heating.jpg',
  },
  {
    title: 'Чиста вода без компромісів',
    text: 'Фільтри, зворотні осмоси і насоси для стабільного водопостачання.',
    href: '/c/vodoochyshchennya',
    cta: 'Переглянути розділ',
    image: '/assets/hero-water.jpg',
  },
]

/** Плитки «Популярні категорії» на головній, у порядку макета, з окремими фото. */
const HOME_TILES: Array<[slug: string, image: string]> = [
  ['opalennya', '/assets/tile-heating.jpg'],
  ['santekhnika', '/assets/shower-system.jpg'],
  ['tepla-pidloha', '/assets/ph-maty-1.jpg'],
  ['nasosy', '/assets/ph-tsyrk-nasosy-1.jpg'],
  ['vodoochyshchennya', '/assets/ph-filtry-1.jpg'],
  ['avtomatyka', '/assets/ph-termostaty-1.jpg'],
]

const ADVANTAGES = [
  { icon: Truck, title: 'Доставка по Україні', text: 'швидко та надійно' },
  { icon: ShieldCheck, title: 'Офіційна гарантія', text: 'від виробників' },
  { icon: Store, title: 'Магазин у Чернівцях', text: 'перегляд і консультація' },
  { icon: Headset, title: 'Професійна підтримка', text: 'підбір і розрахунок систем' },
  { icon: Users, title: 'Гуртові умови', text: 'для монтажників та компаній' },
]

export default async function HomePage() {
  const { products, categoryTree } = await getStorefrontCatalogData()

  // Якщо категорій з макета немає (інший каталог), показуємо перші розділи дерева.
  const tiles = HOME_TILES.flatMap(([slug, image]) => {
    const node = categoryTree.find((item) => item.slug === slug)
    return node ? [{ ...node, imageUrl: image }] : []
  })
  const homeTiles = tiles.length >= 3 ? tiles : categoryTree.slice(0, 6)

  const onSale = products.filter((product) => product.oldPrice !== null && product.oldPrice > product.price).slice(0, 4)
  const newest = products.slice(-4).reverse()

  const brandCounts = new Map<string, { title: string; count: number }>()
  for (const product of products) {
    const entry = brandCounts.get(product.brandSlug) ?? { title: product.brandTitle, count: 0 }
    entry.count += 1
    brandCounts.set(product.brandSlug, entry)
  }
  const topBrands = Array.from(brandCounts, ([slug, value]) => ({ slug, ...value }))
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, 'uk'))
    .slice(0, 12)

  return (
    <>
      <HeroSlider slides={HERO_SLIDES} />

      {/* Переваги магазину */}
      <section aria-label="Переваги магазину" className="bg-[#F6F7F8]">
        <ul className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-4 grid grid-cols-2 lg:grid-cols-5 gap-x-6 gap-y-4 lg:gap-x-0">
          {ADVANTAGES.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-center gap-3 lg:gap-2.5 lg:justify-center lg:px-2 lg:border-l lg:border-[#D9DDE2] lg:first:border-l-0">
              <Icon className="size-9 lg:size-8 shrink-0 text-[#14293D]" strokeWidth={1.5} aria-hidden="true" />
              <span className="leading-tight">
                <span className="block text-[13px] font-semibold text-[#14293D] lg:whitespace-nowrap">{title}</span>
                <span className="block text-[11px] text-[#737B75] lg:whitespace-nowrap">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Популярні категорії */}
      <section className="py-8 md:py-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex items-end justify-between gap-4 mb-5">
            <h2 className="font-display font-bold text-2xl sm:text-[26px] text-[#14293D]">Популярні категорії</h2>
          </div>
          <CategoryTiles nodes={homeTiles} columns="lg:grid-cols-6" />
        </div>
      </section>

      {onSale.length > 0 && (
        <section className="pb-10 md:pb-14">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
            <div className="flex items-end justify-between gap-4 mb-6">
              <h2 className="font-display font-semibold text-2xl sm:text-3xl text-[#14293D]">Акційні пропозиції</h2>
              <Link href="/akcii" className="text-sm font-medium text-[#D6303F] hover:underline whitespace-nowrap">
                Усі акції →
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
              {onSale.map((product) => (
                <ProductCard key={product.sku} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {newest.length > 0 && (
        <section className="pb-10 md:pb-14">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
            <h2 className="font-display font-semibold text-2xl sm:text-3xl text-[#14293D] mb-6">Нові надходження</h2>
            <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-5">
              {newest.map((product) => (
                <ProductCard key={product.sku} product={product} />
              ))}
            </div>
          </div>
        </section>
      )}

      {topBrands.length > 0 && (
        <section className="pb-10 md:pb-14">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
            <div className="flex items-end justify-between gap-4 mb-6">
              <h2 className="font-display font-semibold text-2xl sm:text-3xl text-[#14293D]">Бренди</h2>
              <Link href="/brendy" className="text-sm font-medium text-[#3C7BA3] hover:underline whitespace-nowrap">
                Усі бренди →
              </Link>
            </div>
            <ul className="flex flex-wrap gap-3">
              {topBrands.map((brand) => (
                <li key={brand.slug}>
                  <Link
                    href={`/brendy/${encodeURIComponent(brand.slug)}`}
                    className="inline-block px-5 py-3 rounded-[8px] bg-white border border-[#ECEBEB] hover:border-[#14293D] text-sm font-medium text-[#14293D] transition-colors"
                  >
                    {brand.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* 3. ПРО КОМПАНІЮ + ФІРМОВА ВИВІСКА ШОУРУМУ + ДОСТАВКА Й ГАРАНТІЯ */}
      <section id="about" className="py-12 md:py-16 border-t border-[#ECEBEB]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3">
                <p className="text-xs tracking-[0.08em] text-[#3C7BA3] font-medium">
                  ПРО КОМПАНІЮ · HYDRONOM FOR LIFE
                </p>
                <h2 className="font-display font-medium text-2xl sm:text-3xl text-[#14293D]">
                  Стриманий вибір якості для вашого інтер&apos;єру
                </h2>
                <p className="text-sm text-[#737B75] leading-relaxed">
                  Магазин сантехніки та товарів для ванної кімнати в Чернівцях. Допомагаємо приватним
                  клієнтам і дизайнерам інтер&apos;єру комплектувати проєкти так, щоб кожна деталь
                  поєднувалася за стилем, фактурою й бюджетом.
                </p>
              </div>

              <figure className="rounded-[10px] bg-[#FFFFFF] border border-[#ECEBEB] p-2.5 shadow-sm">
                <div className="rounded-[6px] overflow-hidden bg-[#14293D]">
                  <img
                    src="/assets/hydronom-banner.jpg"
                    alt="Фірмовий банер магазину Hydronom For Life у Чернівцях"
                    className="w-full h-auto object-cover block"
                    loading="lazy"
                  />
                </div>
                <figcaption className="px-1.5 pt-2.5 pb-0.5 flex items-center justify-between gap-3 text-xs text-[#737B75]">
                  <span className="min-w-0">Фірмова вивіска шоуруму Hydronom</span>
                  <span className="font-medium text-[#14293D] whitespace-nowrap shrink-0">
                    вул. Шухевича,&nbsp;7
                  </span>
                </figcaption>
              </figure>
            </div>

            <div className="lg:col-span-7 grid sm:grid-cols-2 gap-5">
              <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 space-y-2">
                <span className="inline-block w-2 h-2 rounded-full bg-[#3C7BA3]" />
                <h3 className="font-display font-medium text-base text-[#14293D]">
                  Перевірені європейські бренди
                </h3>
                <p className="text-sm text-[#737B75] leading-relaxed">
                  Оригінальна сантехніка з сертифікованими комплектуючими — без випадкових компромісів
                  у якості.
                </p>
              </div>

              <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 space-y-2">
                <span className="inline-block w-2 h-2 rounded-full bg-[#3C7BA3]" />
                <h3 className="font-display font-medium text-base text-[#14293D]">
                  Підбір під дизайн-проєкт
                </h3>
                <p className="text-sm text-[#737B75] leading-relaxed">
                  Узгоджуємо приховані монтажні частини, змішувачі, кераміку та аксесуари в єдиній
                  кольоровій гамі.
                </p>
              </div>

              <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 space-y-2">
                <span className="inline-block w-2 h-2 rounded-full bg-[#3C7BA3]" />
                <h3 className="font-display font-medium text-base text-[#14293D]">
                  Шоурум у Чернівцях
                </h3>
                <p className="text-sm text-[#737B75] leading-relaxed">
                  На вул. Шухевича, 7 можна наживо оцінити відтінки металів, матову кераміку та
                  отримати фахову консультацію.
                </p>
              </div>

              <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 space-y-2">
                <span className="inline-block w-2 h-2 rounded-full bg-[#3C7BA3]" />
                <h3 className="font-display font-medium text-base text-[#14293D]">
                  Рейтинг 5.0 на Google Картах
                </h3>
                <p className="text-sm text-[#737B75] leading-relaxed">
                  Довіра покупців підтверджена найвищими оцінками та відгуками про швидкість підбору й
                  сервіс.
                </p>
              </div>
            </div>
          </div>

          <div id="delivery" className="grid md:grid-cols-2 gap-6 pt-8 border-t border-[#14293D]/10">
            <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 sm:p-8 space-y-4">
              <p className="text-xs tracking-[0.08em] text-[#3C7BA3] font-medium">
                ДОСТАВКА Й ОПЛАТА
              </p>
              <h3 className="font-display font-medium text-xl text-[#14293D]">
                Зручне отримання замовлення
              </h3>
              <ul className="space-y-2.5 text-sm text-[#737B75]">
                <li>
                  • <strong className="font-medium text-[#14293D]">Самовивіз у Чернівцях:</strong>{' '}
                  вул. Шухевича, 7 ({STORE_INFO.schedule}).
                </li>
                <li>
                  • <strong className="font-medium text-[#14293D]">Доставка по Україні:</strong> Нова
                  Пошта у відділення, поштомат або кур&apos;єром за адресою.
                </li>
                <li>
                  • <strong className="font-medium text-[#14293D]">Оплата:</strong> на офіційні
                  реквізити ФОП (IBAN Ощадбанк) або післяплата при отриманні.
                </li>
              </ul>
            </div>

            <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 sm:p-8 space-y-4">
              <p className="text-xs tracking-[0.08em] text-[#3C7BA3] font-medium">
                ГАРАНТІЯ ТА ПОВЕРНЕННЯ
              </p>
              <h3 className="font-display font-medium text-xl text-[#14293D]">
                Офіційна підтримка виробника
              </h3>
              <ul className="space-y-2.5 text-sm text-[#737B75]">
                <li>
                  • <strong className="font-medium text-[#14293D]">Гарантійний термін:</strong> від 2
                  до 10 років залежно від категорії та бренду.
                </li>
                <li>
                  • <strong className="font-medium text-[#14293D]">Обмін і повернення:</strong>{' '}
                  протягом 14 днів за умови збереження товарного вигляду та пакування.
                </li>
                <li>
                  • <strong className="font-medium text-[#14293D]">Перевірка перед відправкою:</strong>{' '}
                  кожен виріб оглядається на цілісність та комплектність.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}
