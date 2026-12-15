import Link from 'next/link'
import React from 'react'
import { LEGAL_DRAFT_NOTICE } from '@/lib/store-config'

export function LegalLayout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="max-w-[860px] mx-auto px-4 sm:px-6 py-12">
      <nav className="text-xs text-[#737B75] mb-6">
        <Link href="/" className="hover:text-[#292E2B]">Головна</Link>
        {' / '}
        <span className="text-[#292E2B]">{title}</span>
      </nav>
      <h1 className="font-display text-3xl font-semibold text-[#292E2B] mb-6">{title}</h1>
      {LEGAL_DRAFT_NOTICE && (
        <p className="mb-6 p-3 rounded-[6px] bg-amber-50 border border-amber-200 text-xs text-amber-800">
          Текст у процесі погодження. Остаточну версію буде опубліковано до запуску магазину.
        </p>
      )}
      <div className="space-y-4 text-sm leading-relaxed text-[#4B5563]">{children}</div>
    </section>
  )
}
