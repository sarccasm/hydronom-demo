'use client'

import Link from 'next/link'
import React, { useMemo, useRef, useState } from 'react'
import type { StorefrontCategory, StorefrontProduct } from '@/lib/catalog-queries'
import { faucetFacets, matchingOptions } from '@/lib/catalog-interaction'
import { buildSpecFacets, matchesSpecSelection, type SpecSelection } from '@/lib/spec-facets'
import { formatUah, getColorHex } from '@/lib/store-config'
import { useStore } from './StoreContext'

export function ProductCard({
  product,
  options = product.purchaseOptions,
}: {
  product: StorefrontProduct
  options?: StorefrontProduct['purchaseOptions']
}) {
  const { addToCart, wishlist, toggleWishlist, compareList, toggleCompare } = useStore()
  const defaultOption = options.find((option) => option.available) ?? options[0]
  const [selectedKey, setSelectedKey] = useState(defaultOption.variantSku ?? defaultOption.finish)
  const selected = options.find((option) => (option.variantSku ?? option.finish) === selectedKey)
    ?? defaultOption
  const isWished = wishlist.includes(product.sku)
  const isCompared = compareList.includes(product.sku)

  return (
    <article className="group rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] hover:border-[#3C7BA3] p-4 flex flex-col transition-all">
      <div className="relative aspect-square bg-[#FFFFFF] rounded-[6px] overflow-hidden mb-3 flex items-center justify-center">
        <Link href={`/product/${product.slug}`} className="w-full h-full flex items-center justify-center">
          <img
            src={product.imageUrl}
            alt={product.title}
            className="w-4/5 h-4/5 object-contain group-hover:scale-[1.03] transition-transform duration-300"
            loading="lazy"
          />
        </Link>

        <div className="absolute top-1.5 left-1.5 flex flex-col gap-1">
          {selected.available ? (
            <span className="px-2 py-0.5 rounded-[4px] bg-[#F7F8F6] border border-[#ECEBEB] text-[11px] text-[#3C7BA3] font-medium">
              В наявності
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-[4px] bg-[#F7F8F6] border border-[#ECEBEB] text-[11px] text-[#737B75]">
              Під замовлення
            </span>
          )}
        </div>

        <div className="absolute top-1.5 right-1.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.sku)}
            title="Додати в обране"
            className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs transition-colors ${
              isWished
                ? 'bg-[#14293D] text-white border-[#14293D]'
                : 'bg-white/90 text-[#737B75] border-[#ECEBEB] hover:text-[#14293D]'
            }`}
          >
            ♥
          </button>
          <button
            type="button"
            onClick={() => toggleCompare(product.sku)}
            title="Порівняти характеристики"
            className={`w-7 h-7 rounded-full border flex items-center justify-center text-[11px] font-semibold transition-colors ${
              isCompared
                ? 'bg-[#3C7BA3] text-white border-[#3C7BA3]'
                : 'bg-white/90 text-[#737B75] border-[#ECEBEB] hover:text-[#14293D]'
            }`}
          >
            ⇄
          </button>
        </div>
      </div>

      <div className="text-[11px] text-[#737B75] flex items-center justify-between gap-2">
        <span>{product.brandTitle}</span>
        <span className="font-mono">Арт. {selected.sku}</span>
      </div>

      <Link
        href={`/product/${product.slug}`}
        className="font-display font-medium text-sm sm:text-base text-[#14293D] hover:text-[#3C7BA3] transition-colors mt-1 line-clamp-2 min-h-[2.5rem]"
      >
        {product.title}
      </Link>

      {/* Кольори / Покриття */}
      <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
        {options.filter((option) => option.finish).map((option) => (
          <button
            key={option.variantSku ?? option.finish}
            type="button"
            title={option.variantSku ? `${option.finish} · ${option.sku}` : option.finish}
            aria-label={option.variantSku ? `${option.finish} · ${option.sku}` : option.finish}
            aria-pressed={selected === option}
            onClick={() => setSelectedKey(option.variantSku ?? option.finish)}
            style={{ backgroundColor: getColorHex(option.finish) }}
            className={`w-4 h-4 rounded-full border ${
              selected === option ? 'ring-2 ring-[#14293D] ring-offset-1' : 'border-[#D1D5DB]'
            }`}
          />
        ))}
        <span className="text-[11px] text-[#737B75] ml-1 truncate">{selected.finish}</span>
      </div>

      <div className="mt-auto pt-4 flex items-center justify-between gap-2">
        <div>
          {product.oldPrice && product.oldPrice > product.price && (
            <span className="block text-xs text-[#737B75] line-through">
              {formatUah(product.oldPrice)}
            </span>
          )}
          <span className="font-display font-semibold text-base sm:text-lg text-[#14293D]">
            {formatUah(selected.price)}
          </span>
        </div>

        <button
          type="button"
          disabled={!selected.available}
          onClick={() =>
            addToCart({
              sku: product.sku,
              slug: product.slug,
              title: product.title,
              price: selected.price,
              variantSku: selected.variantSku,
              stock: selected.stock,
              imageUrl: product.imageUrl,
              color: selected.finish,
            })
          }
          className="px-3.5 py-2 rounded-[6px] bg-[#14293D] hover:bg-[#0E1E2E] disabled:bg-[#ECEBEB] disabled:text-[#737B75] text-white text-xs font-medium transition-colors"
        >
          У кошик
        </button>
      </div>
    </article>
  )
}

const CATALOG_PAGE_SIZE = 12

export function CatalogInteractiveSection({
  products,
  categories,
  brands,
  initialCategorySlug = '',
  initialQuery = '',
  filterSpecs = [],
  useSpecFacets = true,
}: {
  products: StorefrontProduct[]
  categories: StorefrontCategory[]
  brands: string[]
  initialCategorySlug?: string
  initialQuery?: string
  /** Назви характеристик, які власник задав фільтрами категорії; порожньо — підбираються автоматично. */
  filterSpecs?: string[]
  /** Для змішаних добірок (пошук, бренд, акції) фільтри за характеристиками вимикають. */
  useSpecFacets?: boolean
}) {
  const { recentlyViewed } = useStore()
  const maxCatalogPrice = useMemo(
    () => Math.ceil(Math.max(...products.flatMap((p) => p.purchaseOptions.map((option) => option.price)), 20000) / 1000) * 1000,
    [products],
  )

  const resultsRef = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(1)
  const [selectedCategory, setSelectedCategory] = useState(initialCategorySlug)
  const [selectedBrands, setSelectedBrands] = useState<string[]>([])
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([])
  const [selectedMounts, setSelectedMounts] = useState<string[]>([])
  const [selectedFinishes, setSelectedFinishes] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState(initialQuery)
  const [selectedSpecs, setSelectedSpecs] = useState<SpecSelection>({})
  const [maxPrice, setMaxPrice] = useState(maxCatalogPrice)
  const [inStockOnly, setInStockOnly] = useState(false)
  const [sortBy, setSortBy] = useState<'popular' | 'price-asc' | 'price-desc'>('popular')

  const categoryProducts = useMemo(
    () => selectedCategory ? products.filter((product) => product.categorySlug === selectedCategory) : products,
    [products, selectedCategory],
  )
  const facets = useMemo(
    () => selectedCategory === 'zmishuvachi' ? faucetFacets(categoryProducts) : [],
    [categoryProducts, selectedCategory],
  )
  const specFacets = useMemo(
    () => (useSpecFacets ? buildSpecFacets(categoryProducts, filterSpecs) : []),
    [categoryProducts, filterSpecs, useSpecFacets],
  )
  const visibleBrands = brands.filter((brand) => categoryProducts.some((product) => product.brandTitle === brand))
  const allMaterials = useMemo(
    () => Array.from(new Set(categoryProducts.map((product) => product.material)
      .filter((material) => material && material !== 'Уточнюйте'))).sort((a, b) => a.localeCompare(b, 'uk')),
    [categoryProducts],
  )

  const filtered = useMemo(() => {
    const results = categoryProducts.flatMap((product) => {
      if (selectedBrands.length && !selectedBrands.includes(product.brandTitle)) return []
      if (selectedMaterials.length && !selectedMaterials.includes(product.material)) return []
      if (selectedMounts.length && !selectedMounts.includes(product.mount.trim())) return []
      if (!matchesSpecSelection(product, selectedSpecs)) return []
      const options = matchingOptions(product, {
        query: searchQuery,
        finishes: selectedFinishes,
        inStockOnly,
        maxPrice,
      })
      if (!options.length) return []
      const available = options.filter((option) => option.available)
      const price = Math.min(...(available.length ? available : options).map((option) => option.price))
      return [{ product, options, price }]
    })

    if (sortBy === 'price-asc') return results.sort((a, b) => a.price - b.price)
    if (sortBy === 'price-desc') return results.sort((a, b) => b.price - a.price)
    return results
  }, [categoryProducts, selectedBrands, selectedMaterials, selectedMounts, selectedFinishes, selectedSpecs, inStockOnly, maxPrice, searchQuery, sortBy])

  const lastPage = Math.max(1, Math.ceil(filtered.length / CATALOG_PAGE_SIZE))
  const currentPage = Math.min(page, lastPage)
  const start = (currentPage - 1) * CATALOG_PAGE_SIZE
  const visibleProducts = filtered.slice(start, start + CATALOG_PAGE_SIZE)
  const pageNumbers = Array.from({ length: lastPage }, (_, index) => index + 1)
    .filter((number) => lastPage <= 5 || number === 1 || number === lastPage || Math.abs(currentPage - number) <= 1)

  const goToPage = (number: number) => {
    setPage(number)
    resultsRef.current?.focus({ preventScroll: true })
    resultsRef.current?.scrollIntoView({ block: 'start' })
  }

  const changeCategory = (slug: string) => {
    setPage(1)
    setSelectedCategory(slug)
    setSelectedBrands([])
    setSelectedMaterials([])
    setSelectedMounts([])
    setSelectedFinishes([])
    setSelectedSpecs({})
  }

  const toggleSpec = (facetKey: string, value: string) => {
    setPage(1)
    setSelectedSpecs((current) => {
      const chosen = current[facetKey] ?? []
      const next = chosen.includes(value) ? chosen.filter((item) => item !== value) : [...chosen, value]
      return { ...current, [facetKey]: next }
    })
  }

  const recentProducts = useMemo(
    () =>
      recentlyViewed
        .map((sku) => products.find((p) => p.sku === sku))
        .filter((p): p is StorefrontProduct => Boolean(p))
        .slice(0, 4),
    [recentlyViewed, products],
  )

  const toggleArr = (arr: string[], val: string, setter: (next: string[]) => void) => {
    setPage(1)
    setter(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val])
  }

  return (
    <section id="catalog" className="py-12 md:py-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12">
        {/* Популярні категорії з прямими SEO-посиланнями /c/[slug] */}
        {!initialCategorySlug && categories.length > 0 && (
          <div className="mb-12">
            <div className="flex items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="font-display font-medium text-2xl sm:text-[1.75rem] text-[#14293D]">
                  Категорії каталогу
                </h2>
                <p className="text-sm text-[#737B75] mt-1">
                  Швидка фільтрація або перехід на окрему SEO-сторінку категорії
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {categories.map((cat) => (
                <div
                  key={cat.slug}
                  className={`rounded-[8px] bg-[#FFFFFF] border p-3.5 transition-all flex flex-col justify-between ${
                    selectedCategory === cat.slug ? 'border-[#14293D]' : 'border-[#ECEBEB] hover:border-[#3C7BA3]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      changeCategory(selectedCategory === cat.slug ? '' : cat.slug)
                    }
                    className="text-left"
                  >
                    <div className="aspect-square bg-white flex items-center justify-center overflow-hidden mb-2.5">
                      <img src={cat.imageUrl} alt={cat.title} className="w-3/4 h-3/4 object-contain" />
                    </div>
                    <p className="font-medium text-xs sm:text-sm text-[#14293D] leading-snug">
                      {cat.title}
                    </p>
                  </button>
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#ECEBEB]/70 text-[11px] text-[#737B75]">
                    <span>{cat.count} од.</span>
                    <Link href={`/c/${cat.slug}`} className="hover:text-[#14293D] underline">
                      Сторінка →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Живий пошук + Сортування */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex-1 min-w-[240px] max-w-md">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => { setPage(1); setSearchQuery(e.target.value) }}
              aria-label="Пошук за назвою, брендом або артикулом"
              placeholder="Назва, бренд або артикул"
              className="w-full px-4 py-2.5 rounded-[6px] bg-white border border-[#ECEBEB] focus:border-[#14293D] outline-none text-sm"
            />
          </div>

          <div className="flex items-center gap-3 text-xs sm:text-sm">
            <span aria-live="polite" className="text-[#737B75]">Знайдено: {filtered.length}</span>
            <select
              value={sortBy}
              onChange={(e) => {
                setPage(1)
                setSortBy(e.target.value as 'popular' | 'price-asc' | 'price-desc')
              }}
              className="px-3 py-2 rounded-[6px] bg-white border border-[#ECEBEB] text-[#14293D]"
            >
              <option value="popular">За замовчуванням</option>
              <option value="price-asc">Від дешевших до дорожчих</option>
              <option value="price-desc">Від дорожчих до дешевших</option>
            </select>
          </div>
        </div>

        {/* Сітка: Лівий сайдбар фасетних фільтрів + Товари */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <aside className="lg:col-span-3 rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] p-5 space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-sm text-[#14293D]">Фільтри</h3>
              <button
                type="button"
                onClick={() => {
                  changeCategory(initialCategorySlug)
                  setSearchQuery('')
                  setMaxPrice(maxCatalogPrice)
                  setInStockOnly(false)
                }}
                className="text-xs text-[#737B75] hover:text-[#14293D] underline"
              >
                Скинути
              </button>
            </div>

            {/* Ціна */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-[#737B75]">Ціна</span>
                <span className="font-medium">до {formatUah(maxPrice)}</span>
              </div>
              <input
                type="range"
                aria-label="Максимальна ціна"
                min={0}
                max={maxCatalogPrice}
                step={500}
                value={maxPrice}
                onChange={(e) => { setPage(1); setMaxPrice(Number(e.target.value)) }}
                className="w-full accent-[#14293D]"
              />
            </div>

            {/* Наявність */}
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => { setPage(1); setInStockOnly(e.target.checked) }}
                className="accent-[#14293D]"
              />
              <span>Лише в наявності</span>
            </label>

            {/* Категорії */}
            {!initialCategorySlug && (
              <div className="space-y-2 pt-4 border-t border-[#ECEBEB]">
                <p className="text-xs font-semibold text-[#14293D]">Категорія</p>
                <div className="space-y-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => changeCategory('')}
                    className={`block w-full text-left py-1 ${
                      selectedCategory === '' ? 'font-semibold text-[#14293D]' : 'text-[#737B75]'
                    }`}
                  >
                    Усі категорії ({products.length})
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => changeCategory(c.slug)}
                      className={`block w-full text-left py-1 ${
                        selectedCategory === c.slug
                          ? 'font-semibold text-[#14293D]'
                          : 'text-[#737B75] hover:text-[#14293D]'
                      }`}
                    >
                      {c.title} ({c.count})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Бренди */}
            {visibleBrands.length > 0 && (
              <div className="space-y-2 pt-4 border-t border-[#ECEBEB]">
                <p className="text-xs font-semibold text-[#14293D]">Бренд виробника</p>
                <div className="space-y-1.5 text-xs max-h-44 overflow-y-auto">
                  {visibleBrands.map((br) => (
                    <label key={br} className="flex items-center gap-2 cursor-pointer text-[#737B75] hover:text-[#14293D]">
                      <input
                        type="checkbox"
                        checked={selectedBrands.includes(br)}
                        onChange={() => toggleArr(selectedBrands, br, setSelectedBrands)}
                        className="accent-[#14293D]"
                      />
                      <span>{br}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {facets.map(({ key, label, values }) => {
              const selection = key === 'mount' ? selectedMounts : selectedFinishes
              const setSelection = key === 'mount' ? setSelectedMounts : setSelectedFinishes
              return (
                <fieldset key={key} className="min-w-0 space-y-1.5 border-t border-[#ECEBEB] pt-3 text-xs">
                  <legend className="pr-2 font-semibold text-[#14293D]">{label}</legend>
                  {values.map((value) => (
                    <label key={value} className="flex items-center gap-2 text-[#737B75]">
                      <input
                        type="checkbox"
                        checked={selection.includes(value)}
                        onChange={() => toggleArr(selection, value, setSelection)}
                        className="accent-[#14293D]"
                      />
                      <span>{value}</span>
                    </label>
                  ))}
                </fieldset>
              )
            })}

            {/* Фільтри за характеристиками (свої в кожній категорії) */}
            {specFacets.map((facet) => (
              <fieldset key={facet.key} className="min-w-0 space-y-1.5 border-t border-[#ECEBEB] pt-3 text-xs">
                <legend className="pr-2 font-semibold text-[#14293D]">{facet.label}</legend>
                {facet.values.map(({ value, count }) => (
                  <label key={value} className="flex items-center gap-2 cursor-pointer text-[#737B75] hover:text-[#14293D]">
                    <input
                      type="checkbox"
                      checked={(selectedSpecs[facet.key] ?? []).includes(value)}
                      onChange={() => toggleSpec(facet.key, value)}
                      className="accent-[#14293D]"
                    />
                    <span className="flex-1">{value}</span>
                    <span className="text-[11px] text-[#9AA3AD]">{count}</span>
                  </label>
                ))}
              </fieldset>
            ))}

            {/* Матеріал */}
            {allMaterials.length > 0 && (
              <div className="space-y-2 pt-4 border-t border-[#ECEBEB]">
                <p className="text-xs font-semibold text-[#14293D]">Матеріал</p>
                <div className="space-y-1.5 text-xs">
                  {allMaterials.map((mat) => (
                    <label key={mat} className="flex items-center gap-2 cursor-pointer text-[#737B75] hover:text-[#14293D]">
                      <input
                        type="checkbox"
                        checked={selectedMaterials.includes(mat)}
                        onChange={() => toggleArr(selectedMaterials, mat, setSelectedMaterials)}
                        className="accent-[#14293D]"
                      />
                      <span>{mat}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </aside>

          <div ref={resultsRef} tabIndex={-1} className="scroll-mt-20 lg:col-span-9" aria-label="Результати каталогу">
            <p role="status" className="sr-only">
              {filtered.length > 0 && `Сторінка ${currentPage} з ${lastPage}. Товари ${start + 1}–${start + visibleProducts.length}.`}
            </p>
            {filtered.length === 0 ? (
              <div className="rounded-[8px] bg-white border border-[#ECEBEB] p-12 text-center space-y-2">
                <p className="font-medium text-base">За обраними фільтрами товарів не знайдено</p>
                <p className="text-xs text-[#737B75]">
                  Спробуйте змінити параметри пошуку або скинути фільтри.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
                {visibleProducts.map(({ product, options }) => (
                  <ProductCard key={product.sku} product={product} options={options} />
                ))}
              </div>
            )}

            {lastPage > 1 && (
              <nav aria-label="Сторінки каталогу" className="mt-8 flex flex-wrap items-center justify-center gap-1.5">
                <button
                  type="button"
                  aria-label="Попередня сторінка"
                  disabled={currentPage === 1}
                  onClick={() => goToPage(currentPage - 1)}
                  className="size-9 rounded border border-[#D1D5DB] bg-white text-sm disabled:opacity-40"
                >
                  ‹
                </button>
                {pageNumbers.map((number, index) => (
                  <React.Fragment key={number}>
                    {index > 0 && number - pageNumbers[index - 1] > 1 && (
                      <span aria-hidden="true" className="px-1 text-sm">…</span>
                    )}
                    <button
                      type="button"
                      aria-label={`Сторінка ${number}`}
                      aria-current={number === currentPage ? 'page' : undefined}
                      onClick={() => goToPage(number)}
                      className={`size-9 rounded border text-sm ${
                        number === currentPage ? 'border-[#14293D] bg-[#14293D] text-white' : 'border-[#D1D5DB] bg-white hover:border-[#14293D]'
                      }`}
                    >
                      {number}
                    </button>
                  </React.Fragment>
                ))}
                <button
                  type="button"
                  aria-label="Наступна сторінка"
                  disabled={currentPage === lastPage}
                  onClick={() => goToPage(currentPage + 1)}
                  className="size-9 rounded border border-[#D1D5DB] bg-white text-sm disabled:opacity-40"
                >
                  ›
                </button>
              </nav>
            )}

            {/* Нещодавно переглянуті товари */}
            {recentProducts.length > 0 && (
              <div className="mt-14 pt-10 border-t border-[#ECEBEB]">
                <h3 className="font-display font-medium text-xl text-[#14293D] mb-5">
                  Нещодавно переглянуті вами товари
                </h3>
                <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {recentProducts.map((p) => (
                    <ProductCard key={`recent-${p.sku}`} product={p} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
