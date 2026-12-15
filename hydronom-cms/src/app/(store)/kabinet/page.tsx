import type { Metadata } from 'next'
import Link from 'next/link'
import React from 'react'
import { Breadcrumbs } from '@/components/store/Breadcrumbs'
import { MyOrders } from '@/components/store/MyOrders'
import { STORE_INFO } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Особистий кабінет',
  robots: { index: false, follow: false },
}

export default function CabinetPage() {
  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 md:py-10">
      <Breadcrumbs items={[{ label: 'Кабінет' }]} />
      <h1 className="mt-4 font-display font-semibold text-3xl text-[#14293D]">Особистий кабінет</h1>
      <p className="mt-2 max-w-2xl text-sm text-[#737B75]">
        Вхід без пароля: тут зберігаються замовлення, зроблені з цього браузера. Обране й порівняння теж
        запам'ятовуються на цьому пристрої.
      </p>

      <div className="mt-8 grid lg:grid-cols-3 gap-8 items-start">
        <section className="lg:col-span-2 space-y-4">
          <h2 className="font-display font-semibold text-xl text-[#14293D]">Мої замовлення</h2>
          <MyOrders />
        </section>
        <aside className="rounded-[8px] bg-white border border-[#ECEBEB] p-6 space-y-3 text-sm text-[#14293D]">
          <h2 className="font-display font-semibold text-lg">Швидкі посилання</h2>
          <ul className="space-y-2">
            <li><Link href="/obrane" className="text-[#3C7BA3] hover:underline">Обрані товари</Link></li>
            <li><Link href="/dostavka-ta-oplata" className="text-[#3C7BA3] hover:underline">Доставка й оплата</Link></li>
            <li><Link href="/harantiya" className="text-[#3C7BA3] hover:underline">Гарантія</Link></li>
          </ul>
          <p className="text-[#737B75] pt-2 border-t border-[#ECEBEB]">
            Питання щодо замовлення: <a className="text-[#14293D] font-medium" href={STORE_INFO.phoneHref}>{STORE_INFO.phoneDisplay}</a>
          </p>
        </aside>
      </div>
    </div>
  )
}
