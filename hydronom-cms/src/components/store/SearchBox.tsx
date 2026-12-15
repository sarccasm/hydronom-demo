'use client'

import { Search, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import type { CategoryNode } from '@/lib/category-tree'
import { startingPrice, suggestCategories, suggestProducts, type SuggestProduct } from '@/lib/search-suggest'
import { formatUah } from '@/lib/store-config'

// У демонстраційній версії сайт стоїть не в корені домену, а форма не отримує basePath автоматично.
const SEARCH_ACTION =
  (process.env.NEXT_PUBLIC_BASE_PATH ?? '') + (process.env.NEXT_PUBLIC_DEMO === 'true' ? '/poshuk/' : '/poshuk')

type Row = { key: string; href: string; kind: 'category' | 'product' | 'all'; product?: SuggestProduct; label: string }

/** Пошук у шапці: підказки товарів і категорій з'являються вже після перших літер. */
export function SearchBox({
  products,
  categories,
  className = '',
  onDone,
}: {
  products: SuggestProduct[]
  categories: CategoryNode[]
  className?: string
  onDone?: () => void
}) {
  const router = useRouter()
  const listId = useId()
  const rootRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const rows = useMemo<Row[]>(() => {
    const trimmed = query.trim()
    if (!trimmed) return []
    const categoryRows = suggestCategories(categories, trimmed).map((category) => ({
      key: `c-${category.slug}`, href: `/c/${category.slug}`, kind: 'category' as const, label: category.title,
    }))
    const productRows = suggestProducts(products, trimmed, 6).map((product) => ({
      key: `p-${product.sku}`, href: `/product/${product.slug}`, kind: 'product' as const, product, label: product.title,
    }))
    if (!categoryRows.length && !productRows.length) return []
    return [
      ...categoryRows,
      ...productRows,
      { key: 'all', href: `${SEARCH_ACTION}?q=${encodeURIComponent(trimmed)}`, kind: 'all' as const, label: `Усі результати за «${trimmed}»` },
    ]
  }, [query, products, categories])

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const showList = open && query.trim().length > 0
  const finish = () => {
    setOpen(false)
    setActive(-1)
    onDone?.()
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setOpen(false)
      return
    }
    if (!rows.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActive((index) => (index + 1) % rows.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive((index) => (index <= 0 ? rows.length - 1 : index - 1))
    } else if (event.key === 'Enter' && active >= 0 && rows[active]) {
      event.preventDefault()
      const href = rows[active].href
      finish()
      router.push(href)
    }
  }

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <form
        action={SEARCH_ACTION}
        method="get"
        role="search"
        onSubmit={finish}
        className="flex"
      >
        <label htmlFor={`${listId}-input`} className="sr-only">Пошук товару, бренду, артикулу</label>
        <div className="relative flex-1 min-w-0 flex">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-[18px] text-[#14293D]" strokeWidth={1.75} aria-hidden="true" />
        <input
          id={`${listId}-input`}
          name="q"
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          role="combobox"
          aria-expanded={showList && rows.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setOpen(true); setActive(-1) }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Пошук товару, бренду, артикулу…"
          className="min-w-0 flex-1 pl-10 pr-9 h-[38px] rounded-l-[6px] bg-white border border-r-0 border-[#D5DAE0] focus:border-[#14293D] outline-none text-sm placeholder:text-[#5B6470]"
        />
        {query && (
          <button
            type="button"
            aria-label="Очистити пошук"
            onClick={() => { setQuery(''); setActive(-1) }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#737B75] hover:text-[#14293D]"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
        </div>
        <button
          type="submit"
          aria-label="Знайти"
          className="w-12 h-[38px] rounded-r-[6px] bg-[#14293D] hover:bg-[#0E1E2E] text-white flex items-center justify-center"
        >
          <Search className="size-[18px]" aria-hidden="true" />
        </button>
      </form>

      {showList && rows.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Підказки пошуку"
          className="absolute left-0 right-0 top-full mt-1 z-50 max-h-[70vh] overflow-auto rounded-[8px] border border-[#D5DAE0] bg-white shadow-xl py-1"
        >
          {rows.map((row, index) => (
            <li key={row.key} role="presentation">
              <Link
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                href={row.href}
                onClick={finish}
                onMouseEnter={() => setActive(index)}
                className={`flex items-center gap-3 px-3 py-2 text-sm ${index === active ? 'bg-[#F1F3F5]' : ''} ${row.kind === 'all' ? 'border-t border-[#ECEBEB] mt-1 text-[#3C7BA3] font-medium' : 'text-[#14293D]'}`}
              >
                {row.kind === 'product' && row.product ? (
                  <>
                    <img src={row.product.imageUrl} alt="" className="size-10 shrink-0 rounded bg-[#F1F3F5] object-contain" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{row.product.title}</span>
                      <span className="block text-xs text-[#737B75]">{row.product.brandTitle} · {row.product.categoryTitle}</span>
                    </span>
                    <span className="shrink-0 font-semibold">{formatUah(startingPrice(row.product))}</span>
                  </>
                ) : row.kind === 'category' ? (
                  <>
                    <span className="size-10 shrink-0 rounded bg-[#F1F3F5] flex items-center justify-center text-[10px] uppercase text-[#737B75]">Розділ</span>
                    <span className="flex-1 font-medium">{row.label}</span>
                  </>
                ) : (
                  <span>{row.label}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {showList && rows.length === 0 && (
        <div className="absolute left-0 right-0 top-full mt-1 z-50 rounded-[8px] border border-[#D5DAE0] bg-white shadow-xl px-4 py-3 text-sm text-[#737B75]">
          Нічого не знайдено за «{query.trim()}». Спробуйте іншу назву, бренд або артикул.
        </div>
      )}
    </div>
  )
}
