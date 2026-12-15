'use client'

import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import { readSavedOrders, type SavedOrder } from '@/lib/my-orders'
import { formatUah } from '@/lib/store-config'

/** Список замовлень, зроблених з цього браузера. */
export function MyOrders() {
  const [orders, setOrders] = useState<SavedOrder[] | null>(null)

  useEffect(() => {
    setOrders(readSavedOrders(window.localStorage))
  }, [])

  if (orders === null) return <p className="text-sm text-[#737B75]">Завантаження…</p>
  if (orders.length === 0) {
    return (
      <div className="rounded-[8px] bg-white border border-[#ECEBEB] p-6 text-sm text-[#14293D] space-y-2">
        <p className="font-medium">Замовлень з цього пристрою ще немає.</p>
        <p className="text-[#737B75]">
          Після оформлення замовлення воно з'явиться тут, і ви зможете переглянути статус та реквізити оплати.
        </p>
        <Link href="/katalog" className="inline-block font-medium text-[#3C7BA3] hover:underline">Перейти до каталогу →</Link>
      </div>
    )
  }

  return (
    <ul className="space-y-3">
      {orders.map((order) => (
        <li key={order.token}>
          <Link
            href={`/order/${order.token}`}
            className="flex items-center justify-between gap-4 rounded-[8px] bg-white border border-[#ECEBEB] hover:border-[#3C7BA3] px-5 py-4"
          >
            <span>
              <span className="block font-semibold text-[#14293D]">Замовлення {order.number}</span>
              <span className="block text-xs text-[#737B75]">{new Date(order.date).toLocaleDateString('uk-UA')}</span>
            </span>
            <span className="font-semibold text-[#14293D]">{formatUah(order.total)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
