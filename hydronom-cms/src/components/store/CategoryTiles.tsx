import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'
import type { CategoryNode } from '@/lib/category-tree'

/** Плитки категорій: фото, назва, стрілка. Використовуються на головній і на сторінках розділів. */
export function CategoryTiles({
  nodes,
  columns = 'lg:grid-cols-6',
  showCount = false,
}: {
  nodes: CategoryNode[]
  columns?: string
  showCount?: boolean
}) {
  return (
    <ul className={`grid grid-cols-2 sm:grid-cols-3 ${columns} gap-4`}>
      {nodes.map((node) => (
        <li key={node.slug}>
          <Link
            href={`/c/${node.slug}`}
            className="group block h-full rounded-[6px] bg-white border border-[#ECEBEB] overflow-hidden hover:border-[#3C7BA3] hover:shadow-sm transition-all"
          >
            <div className="aspect-[16/9] bg-[#F1F3F5] flex items-center justify-center overflow-hidden">
              <img
                src={node.imageUrl}
                alt=""
                loading="lazy"
                className={`w-full h-full group-hover:scale-105 transition-transform ${
                  node.imageUrl.endsWith('.svg') ? 'object-contain p-4' : 'object-cover'
                }`}
              />
            </div>
            <div className="flex items-center justify-between gap-2 px-4 py-3">
              <span className="min-w-0">
                <span className="block font-semibold text-sm text-[#14293D] leading-snug">{node.title}</span>
                {showCount && (
                  <span className="block text-[11px] text-[#737B75] mt-0.5">{node.count} товарів</span>
                )}
              </span>
              <ArrowRight className="size-4 shrink-0 text-[#14293D] group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
