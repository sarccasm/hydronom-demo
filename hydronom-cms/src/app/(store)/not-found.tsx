import type { Metadata } from 'next'
import Link from 'next/link'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Сторінку не знайдено',
  robots: { index: false, follow: true },
}

export default function NotFound() {
  return (
    <section className="max-w-[640px] mx-auto px-4 sm:px-6 py-24 text-center">
      <p className="text-xs tracking-[0.2em] text-[#737B75] uppercase">Помилка 404</p>
      <h1 className="font-display text-3xl font-semibold text-[#292E2B] mt-3">
        Сторінку не знайдено
      </h1>
      <p className="mt-4 text-sm text-[#737B75]">
        Можливо, товар більше не в каталозі або адреса введена з помилкою.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="px-6 py-3 rounded-[6px] bg-[#292E2B] hover:bg-[#1a1e1c] text-white text-sm font-medium"
        >
          На головну
        </Link>
        <Link
          href="/#catalog"
          className="px-6 py-3 rounded-[6px] border border-[#ECEBEB] text-[#292E2B] text-sm font-medium hover:bg-[#F7F8F6]"
        >
          До каталогу
        </Link>
      </div>
    </section>
  )
}
