import Link from 'next/link'
import React from 'react'
import { CatalogInteractiveSection } from '@/components/store/CatalogInteractive'
import { getStorefrontCatalogData } from '@/lib/catalog-queries'
import { STORE_INFO } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const { products, categories, brands } = await getStorefrontCatalogData()

  return (
    <>
      {/* 1. HERO SECTION */}
      <section className="pt-6 pb-8 md:pt-8 md:pb-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12">
          <div className="rounded-[12px] bg-[#ECEBEB]/75 border border-[#ECEBEB] px-6 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-16 grid lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs tracking-[0.08em] text-[#737B75] font-medium">
                HYDRONOM · BATHROOM COLLECTION · ЧЕРНІВЦІ
              </p>
              <h1 className="font-display font-semibold text-3xl sm:text-4xl lg:text-[3rem] text-[#292E2B] tracking-[-0.02em] leading-[1.14]">
                Простір чистих форм.
              </h1>
              <p className="text-base sm:text-lg text-[#737B75] leading-relaxed max-w-xl">
                Функціональність. Якість. Комфорт. Продуманий асортимент сантехніки та товарів для
                ванної кімнати з офіційною гарантією та доставкою по всій Україні.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#catalog"
                  className="inline-flex items-center justify-center px-6 py-3 rounded-[6px] bg-[#292E2B] hover:bg-[#1a1e1c] text-white text-sm font-medium transition-colors"
                >
                  Переглянути каталог ({products.length})
                </a>
                <a
                  href={STORE_INFO.phoneHref}
                  className="inline-flex items-center justify-center px-6 py-3 rounded-[6px] bg-transparent hover:bg-[#FFFFFF] border border-[#292E2B] text-[#292E2B] text-sm font-medium transition-colors"
                >
                  Консультація: {STORE_INFO.phoneDisplay}
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              <Link
                href={products[0] ? `/product/${products[0].slug}` : '#catalog'}
                className="rounded-[8px] bg-[#FFFFFF] p-4 border border-[#ECEBEB] hover:border-[#7F9083] transition-colors"
              >
                <div className="aspect-square flex items-center justify-center overflow-hidden bg-[#FFFFFF]">
                  <img
                    src="/assets/faucet-chrome.jpg"
                    alt="Колекція змішувачів Hydronom"
                    className="w-full h-full object-contain"
                  />
                </div>
                <p className="text-xs text-[#737B75] mt-2">Колекція змішувачів →</p>
              </Link>
              <Link
                href={products[3] ? `/product/${products[3].slug}` : '#catalog'}
                className="rounded-[8px] bg-[#FFFFFF] p-4 border border-[#ECEBEB] hover:border-[#7F9083] transition-colors"
              >
                <div className="aspect-square flex items-center justify-center overflow-hidden bg-[#FFFFFF]">
                  <img
                    src="/assets/toilet-wallhung.jpg"
                    alt="Кераміка та інсталяції Hydronom"
                    className="w-full h-full object-contain"
                  />
                </div>
                <p className="text-xs text-[#737B75] mt-2">Кераміка та інсталяції →</p>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ФАСЕТНИЙ КАТАЛОГ ТОВАРІВ (SSR + Interactive Filtering) */}
      <CatalogInteractiveSection products={products} categories={categories} brands={brands} />

      {/* 3. ПРО КОМПАНІЮ + ФІРМОВА ВИВІСКА ШОУРУМУ + ДОСТАВКА Й ГАРАНТІЯ */}
      <section id="about" className="py-12 md:py-16 border-t border-[#ECEBEB]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3">
                <p className="text-xs tracking-[0.08em] text-[#7F9083] font-medium">
                  ПРО КОМПАНІЮ · HYDRONOM FOR LIFE
                </p>
                <h2 className="font-display font-medium text-2xl sm:text-3xl text-[#292E2B]">
                  Стриманий вибір якості для вашого інтер&apos;єру
                </h2>
                <p className="text-sm text-[#737B75] leading-relaxed">
                  Магазин сантехніки та товарів для ванної кімнати в Чернівцях. Допомагаємо приватним
                  клієнтам і дизайнерам інтер&apos;єру комплектувати проєкти так, щоб кожна деталь
                  поєднувалася за стилем, фактурою й бюджетом.
                </p>
              </div>

              <figure className="rounded-[10px] bg-[#FFFFFF] border border-[#ECEBEB] p-2.5 shadow-sm">
                <div className="rounded-[6px] overflow-hidden bg-[#292E2B]">
                  <img
                    src="/assets/hydronom-banner.jpg"
                    alt="Фірмовий банер магазину Hydronom For Life у Чернівцях"
                    className="w-full h-auto object-cover block"
                    loading="lazy"
                  />
                </div>
                <figcaption className="px-1.5 pt-2.5 pb-0.5 flex items-center justify-between gap-3 text-xs text-[#737B75]">
                  <span className="min-w-0">Фірмова вивіска шоуруму Hydronom</span>
                  <span className="font-medium text-[#292E2B] whitespace-nowrap shrink-0">
                    вул. Шухевича,&nbsp;7
                  </span>
                </figcaption>
              </figure>
            </div>

            <div className="lg:col-span-7 grid sm:grid-cols-2 gap-5">
              <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 space-y-2">
                <span className="inline-block w-2 h-2 rounded-full bg-[#7F9083]" />
                <h3 className="font-display font-medium text-base text-[#292E2B]">
                  Перевірені європейські бренди
                </h3>
                <p className="text-sm text-[#737B75] leading-relaxed">
                  Оригінальна сантехніка з сертифікованими комплектуючими — без випадкових компромісів
                  у якості.
                </p>
              </div>

              <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 space-y-2">
                <span className="inline-block w-2 h-2 rounded-full bg-[#7F9083]" />
                <h3 className="font-display font-medium text-base text-[#292E2B]">
                  Підбір під дизайн-проєкт
                </h3>
                <p className="text-sm text-[#737B75] leading-relaxed">
                  Узгоджуємо приховані монтажні частини, змішувачі, кераміку та аксесуари в єдиній
                  кольоровій гамі.
                </p>
              </div>

              <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 space-y-2">
                <span className="inline-block w-2 h-2 rounded-full bg-[#7F9083]" />
                <h3 className="font-display font-medium text-base text-[#292E2B]">
                  Шоурум у Чернівцях
                </h3>
                <p className="text-sm text-[#737B75] leading-relaxed">
                  На вул. Шухевича, 7 можна наживо оцінити відтінки металів, матову кераміку та
                  отримати фахову консультацію.
                </p>
              </div>

              <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 space-y-2">
                <span className="inline-block w-2 h-2 rounded-full bg-[#7F9083]" />
                <h3 className="font-display font-medium text-base text-[#292E2B]">
                  Рейтинг 5.0 на Google Картах
                </h3>
                <p className="text-sm text-[#737B75] leading-relaxed">
                  Довіра покупців підтверджена найвищими оцінками та відгуками про швидкість підбору й
                  сервіс.
                </p>
              </div>
            </div>
          </div>

          <div id="delivery" className="grid md:grid-cols-2 gap-6 pt-8 border-t border-[#292E2B]/10">
            <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 sm:p-8 space-y-4">
              <p className="text-xs tracking-[0.08em] text-[#7F9083] font-medium">
                ДОСТАВКА Й ОПЛАТА
              </p>
              <h3 className="font-display font-medium text-xl text-[#292E2B]">
                Зручне отримання замовлення
              </h3>
              <ul className="space-y-2.5 text-sm text-[#737B75]">
                <li>
                  • <strong className="font-medium text-[#292E2B]">Самовивіз у Чернівцях:</strong>{' '}
                  вул. Шухевича, 7 ({STORE_INFO.schedule}).
                </li>
                <li>
                  • <strong className="font-medium text-[#292E2B]">Доставка по Україні:</strong> Нова
                  Пошта у відділення, поштомат або кур&apos;єром за адресою.
                </li>
                <li>
                  • <strong className="font-medium text-[#292E2B]">Оплата:</strong> на офіційні
                  реквізити ФОП (IBAN Ощадбанк) або післяплата при отриманні.
                </li>
              </ul>
            </div>

            <div className="rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-6 sm:p-8 space-y-4">
              <p className="text-xs tracking-[0.08em] text-[#7F9083] font-medium">
                ГАРАНТІЯ ТА ПОВЕРНЕННЯ
              </p>
              <h3 className="font-display font-medium text-xl text-[#292E2B]">
                Офіційна підтримка виробника
              </h3>
              <ul className="space-y-2.5 text-sm text-[#737B75]">
                <li>
                  • <strong className="font-medium text-[#292E2B]">Гарантійний термін:</strong> від 2
                  до 10 років залежно від категорії та бренду.
                </li>
                <li>
                  • <strong className="font-medium text-[#292E2B]">Обмін і повернення:</strong>{' '}
                  протягом 14 днів за умови збереження товарного вигляду та пакування.
                </li>
                <li>
                  • <strong className="font-medium text-[#292E2B]">Перевірка перед відправкою:</strong>{' '}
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
