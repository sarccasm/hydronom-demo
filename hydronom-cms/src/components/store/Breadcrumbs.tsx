import Link from 'next/link'
import React from 'react'

export interface Crumb {
  label: string
  href?: string
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Навігаційний шлях" className="text-xs text-[#737B75] flex flex-wrap items-center gap-x-2 gap-y-1">
      <Link href="/" className="hover:text-[#14293D]">Головна</Link>
      {items.map((item, index) => (
        <React.Fragment key={`${item.label}-${index}`}>
          <span aria-hidden="true">/</span>
          {item.href && index < items.length - 1 ? (
            <Link href={item.href} className="hover:text-[#14293D]">{item.label}</Link>
          ) : (
            <span className="text-[#14293D] font-medium" aria-current="page">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  )
}
