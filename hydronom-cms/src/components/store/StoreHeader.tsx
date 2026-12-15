'use client'

import { ChevronDown, Clock, Heart, MapPin, Menu, Scale, Search, ShoppingCart, Tag, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'
import type { CategoryNode } from '@/lib/category-tree'
import { STORE_INFO } from '@/lib/store-config'
import { useStore } from './StoreContext'

const INFO_LINKS = [
  { href: '/dlya-profesionaliv', label: 'Для професіоналів' },
  { href: '/pro-kompaniyu', label: 'Про компанію' },
  { href: '/dostavka-ta-oplata', label: 'Доставка й оплата' },
  { href: '/harantiya', label: 'Гарантія' },
  { href: '/kontakty', label: 'Контакти' },
]

// У демонстраційній версії сайт стоїть не в корені домену, а форма не отримує basePath автоматично.
const SEARCH_ACTION =
  (process.env.NEXT_PUBLIC_BASE_PATH ?? '') + (process.env.NEXT_PUBLIC_DEMO === 'true' ? '/poshuk/' : '/poshuk')

function SearchForm({ className = '', onDone }: { className?: string; onDone?: () => void }) {
  return (
    <form action={SEARCH_ACTION} method="get" role="search" onSubmit={onDone} className={`flex ${className}`}>
      <label htmlFor="header-search" className="sr-only">Пошук товару, бренду, артикулу</label>
      <input
        id="header-search"
        name="q"
        type="search"
        placeholder="Пошук товару, бренду, артикулу…"
        className="min-w-0 flex-1 px-4 py-2.5 rounded-l-[8px] bg-white border border-r-0 border-[#D5DAE0] focus:border-[#14293D] outline-none text-sm"
      />
      <button
        type="submit"
        aria-label="Знайти"
        className="px-4 rounded-r-[8px] bg-[#14293D] hover:bg-[#0E1E2E] text-white flex items-center justify-center"
      >
        <Search className="size-5" aria-hidden="true" />
      </button>
    </form>
  )
}

export function StoreHeader({ categories }: { categories: CategoryNode[] }) {
  const pathname = usePathname()
  const { cart, wishlist, compareList, openCart, openCompare } = useStore()
  const totalItems = cart.reduce((acc, item) => acc + item.quantity, 0)

  const [megaOpen, setMegaOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [activeSlug, setActiveSlug] = useState(categories[0]?.slug ?? '')
  const navRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setMegaOpen(false)
    setMobileOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!megaOpen) return
    const onPointer = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) setMegaOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMegaOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [megaOpen])

  const active = categories.find((node) => node.slug === activeSlug) ?? categories[0]

  return (
    <>
      {/* Верхня смуга: адреса, графік, службові сторінки */}
      <div className="hidden md:block bg-[#14293D] text-white text-xs">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 h-10 flex items-center justify-between gap-6">
          <div className="flex items-center gap-5 min-w-0">
            <span className="inline-flex items-center gap-1.5 truncate">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              {STORE_INFO.city}, вул. Шухевича, 7
            </span>
            <span className="hidden lg:inline-flex items-center gap-1.5">
              <Clock className="size-3.5 shrink-0" aria-hidden="true" />
              {STORE_INFO.schedule}
            </span>
          </div>
          <nav aria-label="Службові сторінки" className="flex items-center gap-4">
            {INFO_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="hover:underline whitespace-nowrap">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <header className="sticky top-0 z-40 bg-white border-b border-[#ECEBEB]">
        {/* Основний рядок: логотип, пошук, дії */}
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 h-16 md:h-[84px] flex items-center gap-3 sm:gap-6">
          <button
            type="button"
            aria-label={mobileOpen ? 'Закрити меню' : 'Відкрити меню'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((open) => !open)}
            className="md:hidden size-10 -ml-2 flex items-center justify-center"
          >
            {mobileOpen ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
          </button>

          <Link href="/" className="inline-flex items-center gap-3 shrink-0">
            <img src="/assets/hydronom-emblem.png" alt="" className="size-9 md:size-14 rounded-full object-cover shrink-0" />
            <span className="leading-tight">
              <span className="block font-display font-bold text-lg md:text-3xl tracking-[0.04em] text-[#14293D]">HYDRONOM</span>
              <span className="hidden md:block text-[10px] tracking-[0.04em] text-[#14293D] font-medium">
                САНТЕХНІКА · ОПАЛЕННЯ · ІНЖЕНЕРНІ РІШЕННЯ
              </span>
            </span>
          </Link>

          <SearchForm className="hidden md:flex flex-1 max-w-2xl mx-auto" />

          <div className="ml-auto flex items-center gap-1 sm:gap-2 text-xs text-[#14293D]">
            <Link
              href="/kontakty"
              className="hidden xl:flex items-center gap-2 px-3 py-2 rounded-[6px] hover:bg-[#F1F3F5]"
            >
              <MapPin className="size-6" aria-hidden="true" />
              <span className="leading-tight">Наш магазин<br />у Чернівцях</span>
            </Link>

            <button
              type="button"
              onClick={openCompare}
              title="Порівняння характеристик"
              className="relative flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#F1F3F5]"
            >
              <Scale className="size-6" aria-hidden="true" />
              <span className="hidden sm:block">Порівняння</span>
              {compareList.length > 0 && (
                <span className="absolute top-0 right-1 min-w-5 h-5 px-1 rounded-full bg-[#3C7BA3] text-white text-[11px] flex items-center justify-center">
                  {compareList.length}
                </span>
              )}
            </button>

            <Link
              href="/obrane"
              title="Обрані товари"
              className="relative hidden sm:flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#F1F3F5]"
            >
              <Heart className="size-6" aria-hidden="true" />
              <span>Обране</span>
              {wishlist.length > 0 && (
                <span className="absolute top-0 right-1 min-w-5 h-5 px-1 rounded-full bg-[#3C7BA3] text-white text-[11px] flex items-center justify-center">
                  {wishlist.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={openCart}
              className="relative flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-[6px] hover:bg-[#F1F3F5]"
            >
              <ShoppingCart className="size-6" aria-hidden="true" />
              <span className="hidden sm:block">Кошик</span>
              <span className="absolute top-0 right-0.5 min-w-5 h-5 px-1 rounded-full bg-[#14293D] text-white text-[11px] flex items-center justify-center">
                {totalItems}
              </span>
            </button>
          </div>
        </div>

        {/* Навігаційний рядок з меню «Каталог товарів» */}
        <div ref={navRef} className="relative hidden md:block border-t border-[#ECEBEB]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 h-14 flex items-center gap-6">
            <button
              type="button"
              aria-expanded={megaOpen}
              aria-controls="mega-menu"
              onClick={() => setMegaOpen((open) => !open)}
              className="shrink-0 inline-flex items-center gap-3 px-5 py-2.5 rounded-[6px] bg-[#14293D] hover:bg-[#0E1E2E] text-white text-sm font-semibold"
            >
              <Menu className="size-5" aria-hidden="true" />
              Каталог товарів
              <ChevronDown className={`size-4 transition-transform ${megaOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>

            <nav aria-label="Розділи каталогу" className="flex items-center gap-x-6 text-sm text-[#14293D] overflow-x-auto whitespace-nowrap">
              {categories.map((node) => (
                <Link key={node.slug} href={`/c/${node.slug}`} className="py-1 hover:text-[#3C7BA3]">
                  {node.title}
                </Link>
              ))}
              <Link href="/brendy" className="py-1 hover:text-[#3C7BA3]">Бренди</Link>
              <Link href="/akcii" className="py-1 inline-flex items-center gap-1.5 font-semibold text-[#D6303F] hover:text-[#B02431]">
                <Tag className="size-4" aria-hidden="true" />
                Акції
              </Link>
            </nav>
          </div>

          {megaOpen && active && (
            <div id="mega-menu" className="absolute left-0 right-0 top-full bg-white border-t border-[#ECEBEB] shadow-lg">
              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-6 grid grid-cols-12 gap-8">
                <ul className="col-span-3 space-y-1 border-r border-[#ECEBEB] pr-6">
                  {categories.map((node) => (
                    <li key={node.slug}>
                      <Link
                        href={`/c/${node.slug}`}
                        onMouseEnter={() => setActiveSlug(node.slug)}
                        onFocus={() => setActiveSlug(node.slug)}
                        className={`flex items-center justify-between px-3 py-2 rounded-[6px] text-sm ${
                          node.slug === active.slug ? 'bg-[#F1F3F5] font-semibold text-[#14293D]' : 'text-[#14293D] hover:bg-[#F1F3F5]'
                        }`}
                      >
                        {node.title}
                        <span className="text-[11px] text-[#737B75]">{node.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="col-span-9">
                  <p className="font-display font-semibold text-lg text-[#14293D] mb-3">{active.title}</p>
                  {active.children.length > 0 ? (
                    <ul className="grid grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-2 text-sm">
                      {active.children.map((child) => (
                        <li key={child.slug}>
                          <Link href={`/c/${child.slug}`} className="text-[#14293D] hover:text-[#3C7BA3]">
                            {child.title}
                            <span className="ml-1.5 text-[11px] text-[#737B75]">{child.count}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-[#737B75]">У цьому розділі {active.count} товарів.</p>
                  )}
                  <Link href={`/c/${active.slug}`} className="inline-block mt-5 text-sm font-medium text-[#3C7BA3] hover:underline">
                    Усі товари розділу →
                  </Link>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Мобільне меню */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#ECEBEB] bg-white max-h-[calc(100vh-4rem)] overflow-y-auto px-4 py-4 space-y-4">
            <SearchForm />
            <ul className="divide-y divide-[#ECEBEB] text-sm">
              {categories.map((node) => (
                <li key={node.slug}>
                  <details>
                    <summary className="flex items-center justify-between py-3 cursor-pointer font-medium text-[#14293D] list-none">
                      {node.title}
                      <ChevronDown className="size-4" aria-hidden="true" />
                    </summary>
                    <ul className="pb-3 pl-3 space-y-2">
                      <li><Link href={`/c/${node.slug}`} className="text-[#3C7BA3]">Усі товари розділу</Link></li>
                      {node.children.map((child) => (
                        <li key={child.slug}><Link href={`/c/${child.slug}`} className="text-[#14293D]">{child.title}</Link></li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
              <li><Link href="/brendy" className="block py-3 font-medium text-[#14293D]">Бренди</Link></li>
              <li><Link href="/akcii" className="block py-3 font-semibold text-[#D6303F]">Акції</Link></li>
              <li><Link href="/obrane" className="block py-3 font-medium text-[#14293D]">Обране ({wishlist.length})</Link></li>
            </ul>
            <ul className="grid grid-cols-2 gap-2 text-xs text-[#737B75]">
              {INFO_LINKS.map((link) => (
                <li key={link.href}><Link href={link.href} className="block py-1.5 hover:text-[#14293D]">{link.label}</Link></li>
              ))}
            </ul>
          </div>
        )}
      </header>
    </>
  )
}
