'use client'

import Link from 'next/link'
import { useEffect } from 'react'

export default function StoreError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <section className="max-w-[640px] mx-auto px-4 sm:px-6 py-24 text-center">
      <p className="text-xs tracking-[0.2em] text-[#737B75] uppercase">Щось пішло не так</p>
      <h1 className="font-display text-3xl font-semibold text-[#292E2B] mt-3">
        Сторінка тимчасово недоступна
      </h1>
      <p className="mt-4 text-sm text-[#737B75]">
        Спробуйте оновити сторінку. Якщо помилка повторюється, напишіть нам або зателефонуйте.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="px-6 py-3 rounded-[6px] bg-[#292E2B] hover:bg-[#1a1e1c] text-white text-sm font-medium"
        >
          Спробувати ще раз
        </button>
        <Link
          href="/"
          className="px-6 py-3 rounded-[6px] border border-[#ECEBEB] text-[#292E2B] text-sm font-medium hover:bg-[#F7F8F6]"
        >
          На головну
        </Link>
      </div>
    </section>
  )
}
