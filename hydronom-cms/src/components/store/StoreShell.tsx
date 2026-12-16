'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'
import { comparisonRows } from '@/lib/catalog-interaction'
import type { CategoryNode } from '@/lib/category-tree'
import type { StorefrontProduct } from '@/lib/catalog-queries'
import { saveOrder } from '@/lib/my-orders'
import { fetchNpWarehouses, searchNpSettlements, type NpSettlementOption, type NpWarehouseOption } from '@/lib/novaposhta'
import { formatUah, OWNER_PAYMENT_DETAILS, STORE_INFO } from '@/lib/store-config'
import { CartRecommendations } from './CartRecommendations'
import { useStore } from './StoreContext'
import { StoreHeader } from './StoreHeader'

const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === 'true'

export function StoreShell({
  children,
  allProducts,
  categoryTree,
}: {
  children: React.ReactNode
  allProducts: StorefrontProduct[]
  categoryTree: CategoryNode[]
}) {
  const router = useRouter()
  const {
    cart,
    wishlist,
    compareList,
    isCartOpen,
    isCheckoutOpen,
    isCompareOpen,
    toastMessage,
    openCart,
    closeCart,
    openCheckout,
    closeCheckout,
    openCompare,
    closeCompare,
    updateCartQty,
    removeFromCart,
    clearCart,
    toggleCompare,
    showToast,
  } = useStore()

  const totalItems = cart.reduce((acc, i) => acc + i.quantity, 0)
  const totalSum = cart.reduce((acc, i) => acc + i.price * i.quantity, 0)

  // Поля чекауту
  // Порожньо: покупець вписує номер сам, без попередньо вписаного префікса (раніше дублювався)
  const [phone, setPhone] = useState('')
  const [lastName, setLastName] = useState('')
  const [firstName, setFirstName] = useState('')
  const [deliveryType, setDeliveryType] = useState<'branch' | 'postomat' | 'courier' | 'pickup'>('branch')
  const [cityQuery, setCityQuery] = useState('')
  const [cityRef, setCityRef] = useState('')
  const [cityOptions, setCityOptions] = useState<NpSettlementOption[]>([])
  const [showCityDropdown, setShowCityDropdown] = useState(false)

  const [destination, setDestination] = useState('')
  const [warehouses, setWarehouses] = useState<NpWarehouseOption[]>([])
  const [warehouseOther, setWarehouseOther] = useState(0)
  const [showWarehouseDropdown, setShowWarehouseDropdown] = useState(false)

  const [paymentMethod, setPaymentMethod] = useState<'iban' | 'cod'>('iban')
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const requestKey = useRef('')
  const [cityLookupFailed, setCityLookupFailed] = useState(false)
  const [cityNotFound, setCityNotFound] = useState(false)
  const [warehouseLookupFailed, setWarehouseLookupFailed] = useState(false)

  useEffect(() => {
    if (!isCheckoutOpen || deliveryType === 'pickup' || cityRef || cityQuery.trim().length < 2) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      searchNpSettlements(cityQuery, controller.signal)
        .then((cities) => {
          if (controller.signal.aborted) return
          setCityOptions(cities)
          setCityNotFound(cities.length === 0)
          setShowCityDropdown(true)
        })
        .catch(() => {
          if (!controller.signal.aborted) setCityLookupFailed(true)
        })
    }, 250)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [isCheckoutOpen, deliveryType, cityRef, cityQuery])

  useEffect(() => {
    if (!isCheckoutOpen || !showWarehouseDropdown || !cityRef ||
      deliveryType === 'pickup' || deliveryType === 'courier') return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      fetchNpWarehouses(cityRef, destination, deliveryType, controller.signal)
        .then(({ items, otherCount }) => {
          if (controller.signal.aborted) return
          setWarehouses(items)
          setWarehouseOther(otherCount)
        })
        .catch(() => {
          if (!controller.signal.aborted) setWarehouseLookupFailed(true)
        })
    }, 250)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [isCheckoutOpen, showWarehouseDropdown, cityRef, deliveryType, destination])

  const handleCityInput = (value: string) => {
    setCityQuery(value)
    setCityRef('')
    setCityOptions([])
    setCityLookupFailed(false)
    setCityNotFound(false)
    setShowCityDropdown(false)
    setDestination('')
    setWarehouses([]); setWarehouseOther(0)
    setWarehouseLookupFailed(false)
  }

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (cart.length === 0 || submitting) return
    if (IS_DEMO) {
      setSubmitError('У демонстраційній версії оформлення замовлення вимкнено.')
      return
    }

    setSubmitting(true)
    setSubmitError(null)

    try {
      requestKey.current ||= crypto.randomUUID()
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestKey: requestKey.current,
          customer: { phone, lastName, firstName },
          delivery:
            deliveryType === 'pickup'
              ? {
                  type: 'pickup',
                  city: 'м. Чернівці',
                  destination: 'Самовивіз із шоуруму Hydronom (вул. Шухевича, 7)',
                }
              : {
                  type: deliveryType,
                  city: cityQuery,
                  destination,
                },
          payment: { method: paymentMethod },
          comment,
          items: cart.map((item) => ({
            productSku: item.sku,
            variantSku: item.variantSku,
            expectedUnitPrice: Math.round(item.price * 100) / 100,
            color: item.color,
            quantity: item.quantity,
          })),
        }),
      })

      const data = await res.json()
      if (!res.ok || !data.ok) {
        setSubmitError(data.error || 'Перевірте правильність заповнення полів.')
        setSubmitting(false)
        return
      }

      requestKey.current = ''
      // Запам'ятовуємо замовлення в цьому браузері для сторінки «Кабінет».
      saveOrder(window.localStorage, {
        token: String(data.publicToken),
        number: String(data.orderNumber ?? ''),
        total: Number(data.totalAmount ?? 0),
        date: new Date().toISOString(),
      })
      clearCart()
      closeCheckout()
      setSubmitting(false)
      // Перенаправляємо покупця на захищену сторінку трекінгу його замовлення (з IBAN та статусом!)
      router.push(`/order/${data.publicToken}`)
    } catch {
      setSubmitError("Помилка з'єднання із сервером. Спробуйте ще раз.")
      setSubmitting(false)
    }
  }

  const comparedProducts = allProducts.filter((p) => compareList.includes(p.sku))

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8F6] text-[#14293D]">
      {IS_DEMO && (
        <div role="note" className="pointer-events-none fixed bottom-3 left-3 z-40 rounded-full bg-[#14293D]/90 px-3 py-1.5 text-[11px] text-white shadow">
          Демо-версія: товари умовні, оформлення замовлення вимкнено
        </div>
      )}
      <StoreHeader categories={categoryTree} products={allProducts} />

      {/* MAIN CONTENT */}
      <main className="flex-1">{children}</main>

      {/* FOOTER */}
      <footer id="contacts" className="bg-[#FFFFFF] border-t border-[#ECEBEB] py-12 mt-16">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 grid sm:grid-cols-2 lg:grid-cols-5 gap-8 text-sm">
          <div className="space-y-3">
            <Link href="/" className="inline-flex items-center gap-2">
              <img
                src="/assets/hydronom-emblem.png"
                alt="Hydronom"
                className="w-7 h-7 rounded-full object-cover shrink-0"
              />
              <span className="font-display font-semibold text-base tracking-[0.06em]">
                HYDRONOM
              </span>
            </Link>
            <p className="text-xs text-[#737B75] leading-relaxed">
              Сантехніка, опалення та інженерні системи у Чернівцях з доставкою по всій Україні.
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-medium text-[#14293D]">Каталог</p>
            {categoryTree.map((node) => (
              <Link key={node.slug} href={`/c/${node.slug}`} className="block text-xs text-[#737B75] hover:text-[#14293D]">
                {node.title}
              </Link>
            ))}
            <Link href="/brendy" className="block text-xs text-[#737B75] hover:text-[#14293D]">Бренди</Link>
            <Link href="/akcii" className="block text-xs text-[#737B75] hover:text-[#14293D]">Акції</Link>
          </div>

          <div className="space-y-2">
            <p className="font-medium text-[#14293D]">Шоурум у Чернівцях</p>
            <p className="text-xs text-[#737B75]">{STORE_INFO.address}</p>
            <p className="text-xs text-[#737B75]">{STORE_INFO.schedule}</p>
            <a
              href={STORE_INFO.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs font-medium text-[#3C7BA3] hover:underline"
            >
              ★ 5.0 Відкрити на Google Картах →
            </a>
          </div>

          <div className="space-y-2">
            <p className="font-medium text-[#14293D]">Контакти</p>
            <a href={STORE_INFO.phoneHref} className="block text-xs text-[#14293D] hover:underline">
              {STORE_INFO.phoneDisplay}
            </a>
            <a
              href={`mailto:${STORE_INFO.email}`}
              className="block text-xs text-[#737B75] hover:text-[#14293D]"
            >
              {STORE_INFO.email}
            </a>
            <a
              href={STORE_INFO.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-xs text-[#737B75] hover:text-[#14293D]"
            >
              Instagram: {STORE_INFO.instagramHandle}
            </a>
          </div>

          <div className="space-y-2">
            <p className="font-medium text-[#14293D]">Інформація</p>
            <Link href="/pro-kompaniyu" className="block text-xs text-[#737B75] hover:text-[#14293D]">Про компанію</Link>
            <Link href="/dostavka-ta-oplata" className="block text-xs text-[#737B75] hover:text-[#14293D]">Доставка й оплата</Link>
            <Link href="/harantiya" className="block text-xs text-[#737B75] hover:text-[#14293D]">Гарантія</Link>
            <Link href="/dlya-profesionaliv" className="block text-xs text-[#737B75] hover:text-[#14293D]">Для професіоналів</Link>
            <Link href="/oferta" className="block text-xs text-[#737B75] hover:text-[#14293D]">
              Публічна оферта
            </Link>
            <Link href="/politika-konfidentsiynosti" className="block text-xs text-[#737B75] hover:text-[#14293D]">
              Політика конфіденційності
            </Link>
            <Link href="/povernennya" className="block text-xs text-[#737B75] hover:text-[#14293D]">
              Обмін, повернення і гарантія
            </Link>
            <Link href="/sitemap.xml" className="block text-xs text-[#737B75] hover:text-[#14293D]">
              Карта сайту (sitemap.xml)
            </Link>
          </div>
        </div>
      </footer>

      {/* ВИСУВНИЙ КОШИК */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex justify-end" onClick={closeCart}>
          <div
            className="w-full max-w-md bg-[#FFFFFF] h-full flex flex-col shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#ECEBEB] flex items-center justify-between">
              <h3 className="font-display font-semibold text-lg">Ваш кошик ({totalItems})</h3>
              <button
                type="button"
                onClick={closeCart}
                className="text-sm text-[#737B75] hover:text-[#14293D]"
              >
                Закрити ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <CartRecommendations products={allProducts} />
              {cart.length === 0 ? (
                <p className="text-sm text-[#737B75] text-center py-12">
                  Кошик порожній. Додайте товари з каталогу.
                </p>
              ) : (
                cart.map((item) => (
                  <div
                    key={`${item.sku}-${item.variantSku ?? item.color}`}
                    className="flex items-center gap-3.5 p-3 rounded-[8px] border border-[#ECEBEB] bg-[#F7F8F6]/60"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-16 h-16 rounded-[6px] bg-white border border-[#ECEBEB] object-contain p-1 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/product/${item.slug}`}
                        onClick={closeCart}
                        className="font-medium text-sm text-[#14293D] hover:underline block truncate"
                      >
                        {item.title}
                      </Link>
                      <p className="text-xs text-[#737B75]">
                        Арт. {item.variantSku ?? item.sku}{item.color && ` · ${item.color}`}
                      </p>
                      <p className="text-sm font-semibold mt-1">
                        {formatUah(item.price * item.quantity)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.sku, item.color, item.variantSku)}
                        className="text-[11px] text-[#737B75] hover:text-red-600"
                      >
                        Видалити
                      </button>
                      <div className="inline-flex items-center border border-[#ECEBEB] bg-white rounded-[4px]">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.sku, item.color, -1, item.variantSku)}
                          className="px-2 py-0.5 text-sm"
                        >
                          −
                        </button>
                        <span className="px-2 text-xs font-medium">{item.quantity}</span>
                        <button
                          type="button"
                          disabled={item.stock != null && item.quantity >= item.stock}
                          onClick={() => updateCartQty(item.sku, item.color, 1, item.variantSku)}
                          className="px-2 py-0.5 text-sm"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-6 border-t border-[#ECEBEB] space-y-3 bg-[#F7F8F6]">
                <div className="flex items-center justify-between text-base font-semibold">
                  <span>Разом до сплати:</span>
                  <span>{formatUah(totalSum)}</span>
                </div>
                <button
                  type="button"
                  onClick={openCheckout}
                  className="w-full py-3 rounded-[6px] bg-[#14293D] hover:bg-[#0E1E2E] text-white text-sm font-medium transition-colors"
                >
                  Перейти до оформлення →
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* МОДАЛЬНЕ ВІКНО ПОРІВНЯННЯ ХАРАКТЕРИСТИК */}
      {isCompareOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={closeCompare}
        >
          <div
            className="w-full max-w-5xl max-h-[88vh] overflow-auto bg-white rounded-[12px] border border-[#ECEBEB] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#ECEBEB]">
              <h3 className="font-display font-semibold text-xl">
                Порівняння характеристик ({comparedProducts.length})
              </h3>
              <button
                type="button"
                onClick={closeCompare}
                className="text-sm text-[#737B75] hover:text-[#14293D]"
              >
                Закрити ✕
              </button>
            </div>

            {comparedProducts.length === 0 ? (
              <p className="text-sm text-[#737B75] py-10 text-center">
                Натисніть «Порівняти» на картках 2–4 товарів, щоб зіставити їхні матеріали, монтаж,
                гарантію та характеристики.
              </p>
            ) : (
              <div className="overflow-x-auto mt-4">
                <table aria-label="Характеристики вибраних моделей" className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#ECEBEB]">
                      <th className="py-3 pr-4 text-[#737B75] font-medium w-44">Параметр</th>
                      {comparedProducts.map((p) => (
                        <th scope="col" key={p.sku} className="py-3 px-3 min-w-[180px] align-top">
                          <img
                            src={p.imageUrl}
                            alt={p.title}
                            className="w-20 h-20 object-contain mb-2 border border-[#ECEBEB] rounded p-1"
                          />
                          <Link
                            href={`/product/${p.slug}`}
                            onClick={closeCompare}
                            className="font-semibold text-[#14293D] hover:underline block"
                          >
                            {p.title}
                          </Link>
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-[#3C7BA3] font-semibold">{formatUah(p.price)}</span>
                            <button
                              type="button"
                              onClick={() => toggleCompare(p.sku)}
                              className="text-[11px] text-[#737B75] hover:text-red-600"
                            >
                              Прибрати
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ECEBEB]">
                    {comparisonRows(comparedProducts).map(({ label, values }) => (
                      <tr key={label} className={new Set(values).size > 1 ? 'bg-[#3C7BA3]/10' : ''}>
                        <th scope="row" className="py-2.5 pr-4 font-medium text-[#737B75]">{label}</th>
                        {comparedProducts.map((product, index) => (
                          <td key={product.sku} className="py-2.5 px-3 text-[#14293D]">
                            {values[index]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* МОДАЛЬНЕ ВІКНО ОФОРМЛЕННЯ ЗАМОВЛЕННЯ (НОВА ПОШТА + IBAN + СЕРВЕРНА ПЕРЕВІРКА ЦІН) */}
      {isCheckoutOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={closeCheckout}
        >
          <div
            className="w-full max-w-3xl bg-white rounded-[12px] border border-[#ECEBEB] p-6 sm:p-8 my-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#ECEBEB]">
              <div>
                <p className="text-xs tracking-[0.08em] text-[#3C7BA3] font-medium">
                  HYDRONOM · ОФОРМЛЕННЯ ЗАМОВЛЕННЯ
                </p>
                <h3 className="font-display font-semibold text-xl mt-0.5">
                  Контакти, доставка та оплата
                </h3>
              </div>
              <button
                type="button"
                onClick={closeCheckout}
                className="text-sm text-[#737B75] hover:text-[#14293D]"
              >
                Закрити ✕
              </button>
            </div>

            <form onSubmit={handleCheckoutSubmit} className="mt-6 space-y-6">
              {/* 1. Контакти */}
              <div className="space-y-3">
                <h4 className="font-medium text-sm text-[#14293D]">1. Контактні дані отримувача</h4>
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-[#737B75] mb-1">Прізвище (кирилицею) *</label>
                    <input
                      type="text"
                      required
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Петренко"
                      className="w-full px-3 py-2 rounded-[6px] border border-[#ECEBEB] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#737B75] mb-1">Ім&apos;я (кирилицею) *</label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Олена"
                      className="w-full px-3 py-2 rounded-[6px] border border-[#ECEBEB] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#737B75] mb-1">Телефон *</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+380 XX XXX XX XX"
                      className="w-full px-3 py-2 rounded-[6px] border border-[#ECEBEB] text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Доставка */}
              <div className="space-y-3 pt-2 border-t border-[#ECEBEB]">
                <h4 className="font-medium text-sm text-[#14293D]">2. Доставка</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {(
                    [
                      { id: 'branch', label: 'НП Відділення' },
                      { id: 'postomat', label: 'НП Поштомат' },
                      { id: 'courier', label: "НП Кур'єром" },
                      { id: 'pickup', label: 'Самовивіз (Чернівці)' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setDeliveryType(opt.id)
                        setDestination('')
                        setWarehouses([]); setWarehouseOther(0)
                        setWarehouseLookupFailed(false)
                        setShowWarehouseDropdown(false)
                      }}
                      className={`py-2.5 px-3 rounded-[6px] border font-medium transition-colors ${
                        deliveryType === opt.id
                          ? 'border-[#14293D] bg-[#14293D] text-white'
                          : 'border-[#ECEBEB] bg-[#F7F8F6] text-[#14293D]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {deliveryType === 'pickup' ? (
                  <div className="p-3.5 rounded-[6px] bg-[#F7F8F6] border border-[#ECEBEB] text-xs text-[#737B75]">
                    Самовивіз із шоуруму Hydronom: <strong className="text-[#14293D]">м. Чернівці, вул. Шухевича, 7</strong> ({STORE_INFO.schedule}) — Безкоштовно.
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="relative">
                      <label className="block text-xs text-[#737B75] mb-1">Населений пункт *</label>
                      <input
                        type="text"
                        required
                        value={cityQuery}
                        onChange={(e) => handleCityInput(e.target.value)}
                        placeholder="Почніть вводити місто..."
                        className="w-full px-3 py-2 rounded-[6px] border border-[#ECEBEB] text-sm"
                      />
                      {cityLookupFailed && (
                        <p role="status" className="mt-1 text-xs text-[#737B75]">Підказки недоступні. Вкажіть місто вручну.</p>
                      )}
                      {cityNotFound && !cityLookupFailed && (
                        <p role="status" className="mt-1 text-xs text-[#737B75]">Такого населеного пункту не знайдено. Перевірте назву.</p>
                      )}
                      {showCityDropdown && cityOptions.length > 0 && (
                        <div className="absolute z-30 left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-[#ECEBEB] rounded-[6px] shadow-lg text-xs">
                          {cityOptions.map((c) => (
                            <button
                              key={c.DeliveryCity}
                              type="button"
                              onClick={() => {
                                setCityQuery(c.Present)
                                setCityRef(c.DeliveryCity)
                                setDestination('')
                                setShowCityDropdown(false)
                                setCityLookupFailed(false)
                                setWarehouseLookupFailed(false)
                                setWarehouses([]); setWarehouseOther(0)
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-[#F7F8F6] flex justify-between"
                            >
                              <span>{c.Present}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="relative">
                      <label className="block text-xs text-[#737B75] mb-1">
                        {deliveryType === 'courier'
                          ? 'Вулиця, будинок, квартира *'
                          : deliveryType === 'postomat'
                            ? 'Поштомат Нової Пошти *'
                            : 'Відділення Нової Пошти *'}
                      </label>
                      <input
                        type="text"
                        required
                        value={destination}
                        onFocus={() => deliveryType !== 'courier' && setShowWarehouseDropdown(true)}
                        onChange={(e) => {
                          setDestination(e.target.value)
                          setWarehouses([]); setWarehouseOther(0)
                          setWarehouseLookupFailed(false)
                          if (deliveryType !== 'courier') setShowWarehouseDropdown(true)
                        }}
                        placeholder={
                          deliveryType === 'courier'
                            ? 'вул. Головна, 25, кв. 10'
                            : 'Оберіть зі списку або введіть номер...'
                        }
                        className="w-full px-3 py-2 rounded-[6px] border border-[#ECEBEB] text-sm"
                      />
                      {warehouseLookupFailed && (
                        <p role="status" className="mt-1 text-xs text-[#737B75]">
                          Підказки недоступні. Вкажіть номер або адресу пункту вручну.
                        </p>
                      )}
                      {deliveryType === 'branch' && warehouseOther > 0 && (
                        <p role="status" className="mt-1 text-xs text-[#737B75]">
                          {warehouses.length === 0 ? 'Відділень тут немає, але є' : 'Є також'} поштомати ({warehouseOther}): оберіть «НП Поштомат».
                        </p>
                      )}
                      {showWarehouseDropdown && deliveryType !== 'courier' && warehouses.length > 0 && (
                        <div className="absolute z-30 left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-[#ECEBEB] rounded-[6px] shadow-lg text-xs">
                          {warehouses.map((w) => (
                            <button
                              key={w.Ref}
                              type="button"
                              onClick={() => {
                                setDestination(w.Description)
                                setShowWarehouseDropdown(false)
                              }}
                              className="w-full text-left px-3 py-2 hover:bg-[#F7F8F6]"
                            >
                              {w.Description}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Оплата */}
              <div className="space-y-3 pt-2 border-t border-[#ECEBEB]">
                <h4 className="font-medium text-sm text-[#14293D]">3. Спосіб оплати</h4>
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('iban')}
                    className={`p-3.5 rounded-[6px] border text-left transition-colors ${
                      paymentMethod === 'iban'
                        ? 'border-[#3C7BA3] bg-[#3C7BA3]/10'
                        : 'border-[#ECEBEB]'
                    }`}
                  >
                    <p className="font-semibold text-sm text-[#14293D]">
                      Оплата за реквізитами ФОП (IBAN)
                    </p>
                    <p className="text-[#737B75] mt-0.5">
                      Офіційний рахунок Ощадбанку без комісії накладеного платежу
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cod')}
                    className={`p-3.5 rounded-[6px] border text-left transition-colors ${
                      paymentMethod === 'cod'
                        ? 'border-[#14293D] bg-[#F7F8F6]'
                        : 'border-[#ECEBEB]'
                    }`}
                  >
                    <p className="font-semibold text-sm text-[#14293D]">
                      Післяплата (при отриманні)
                    </p>
                    <p className="text-[#737B75] mt-0.5">
                      Огляд товару у відділенні Нової Пошти або в шоурумі
                    </p>
                  </button>
                </div>

                {paymentMethod === 'iban' && IS_DEMO && (
                  <p className="p-4 rounded-[8px] bg-amber-50 border border-amber-300 text-xs text-amber-900">
                    Демонстраційна версія: реквізити для оплати не показуються. Не переказуйте кошти.
                  </p>
                )}

                {paymentMethod === 'iban' && !IS_DEMO && (
                  <div className="p-4 rounded-[8px] bg-[#F7F8F6] border border-[#3C7BA3]/50 text-xs space-y-1.5">
                    <p className="font-semibold text-[#14293D]">
                      Реквізити ФОП ({OWNER_PAYMENT_DETAILS.bank}, МФО {OWNER_PAYMENT_DETAILS.mfo}):
                    </p>
                    <p>
                      Отримувач: <strong>{OWNER_PAYMENT_DETAILS.recipient}</strong> (Код:{' '}
                      <span className="font-mono">{OWNER_PAYMENT_DETAILS.edrpou}</span>)
                    </p>
                    <p className="font-mono font-semibold text-[#14293D] break-all">
                      IBAN: {OWNER_PAYMENT_DETAILS.iban}
                    </p>
                    <p>
                      Призначення платежу:{' '}
                      <strong className="text-[#3C7BA3]">{OWNER_PAYMENT_DETAILS.purpose}</strong>
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-[#737B75] mb-1">
                  Коментар до замовлення (необов&apos;язково)
                </label>
                <input
                  type="text"
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Побажання щодо комплектації чи часу дзвінка..."
                  className="w-full px-3 py-2 rounded-[6px] border border-[#ECEBEB] text-sm"
                />
              </div>

              {submitError && (
                <div className="p-3 rounded-[6px] bg-red-50 border border-red-200 text-xs text-red-700">
                  {submitError}
                </div>
              )}

              <p className="text-xs text-[#737B75]">
                Натискаючи «Підтвердити замовлення», ви погоджуєтесь з{' '}
                <Link href="/oferta" className="underline hover:text-[#14293D]">офертою</Link> та{' '}
                <Link href="/politika-konfidentsiynosti" className="underline hover:text-[#14293D]">
                  політикою конфіденційності
                </Link>.
              </p>

              <div className="pt-3 border-t border-[#ECEBEB] flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-xs text-[#737B75] block">Підсумкова сума:</span>
                  <span className="font-display font-semibold text-xl text-[#14293D]">
                    {formatUah(totalSum)}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || IS_DEMO}
                  className="disabled:cursor-not-allowed px-7 py-3 rounded-[6px] bg-[#14293D] hover:bg-[#0E1E2E] disabled:opacity-60 text-white text-sm font-medium transition-colors"
                >
                  {IS_DEMO ? 'Замовлення в демо вимкнено' : submitting ? 'Оформлюємо...' : 'Підтвердити замовлення'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-[8px] bg-[#14293D] text-white text-xs sm:text-sm shadow-lg">
          {toastMessage}
        </div>
      )}
    </div>
  )
}
