import Link from 'next/link'
import React from 'react'
import { LEGAL_DRAFT_NOTICE } from '@/lib/store-config'

export function LegalLayout({
  title,
  children,
  showDraftNotice = true,
}: {
  title: string
  children: React.ReactNode
  /** Позначка «текст у процесі погодження» лише для юридичних текстів, не для сторінок з описом магазину. */
  showDraftNotice?: boolean
}) {
  return (
    <section className="max-w-[860px] mx-auto px-4 sm:px-6 py-12">
      <nav className="text-xs text-[#737B75] mb-6">
        <Link href="/" className="hover:text-[#14293D]">Головна</Link>
        {' / '}
        <span className="text-[#14293D]">{title}</span>
      </nav>
      <h1 className="font-display text-3xl font-semibold text-[#14293D] mb-6">{title}</h1>
      {showDraftNotice && LEGAL_DRAFT_NOTICE && (
        <p className="mb-6 p-3 rounded-[6px] bg-amber-50 border border-amber-200 text-xs text-amber-800">
          Текст у процесі погодження. Остаточну версію буде опубліковано до запуску магазину.
        </p>
      )}
      <div className="space-y-4 text-sm leading-relaxed text-[#4B5563]">{children}</div>
    </section>
  )
}
