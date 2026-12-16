import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import { CopyTextButton } from '@/components/store/CopyTextButton'
import { formatUah, OWNER_PAYMENT_DETAILS } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Статус замовлення',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

const statuses: Record<string, string> = {
  new: 'Отримано',
  paid: 'Оплату отримано',
  accepted: 'Прийнято в роботу',
  shipped: 'Відправлено',
  completed: 'Виконано',
  cancelled: 'Скасовано',
}

export default async function OrderStatusPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[a-f0-9]{32}$/.test(token)) notFound()

  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'orders',
    where: { publicToken: { equals: token } },
    select: { orderNumber: true, status: true, ttn: true, totalAmount: true, paymentMethod: true },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  })

  const order = docs[0]
  if (!order || typeof order.orderNumber !== 'string') notFound()

  const status = typeof order.status === 'string' ? statuses[order.status] : undefined
  const ttn = typeof order.ttn === 'string' ? order.ttn.trim() : ''

  return (
    <section className="mx-auto max-w-2xl px-5 py-16">
      <h1 className="mb-6 text-3xl font-semibold">Замовлення {order.orderNumber}</h1>
      <dl className="mb-8 rounded-xl border border-neutral-300 p-6">
        <dt className="text-sm">Поточний статус</dt>
        <dd className="mb-4 font-semibold">{status ?? 'Уточнюється'}</dd>
        {ttn && (
          <>
            <dt className="text-sm">Номер ТТН Нової пошти</dt>
            <dd className="break-words font-semibold">{ttn}</dd>
          </>
        )}
      </dl>
      <div className="mb-8 rounded-xl border border-neutral-300 p-6">
        <p className="mb-3 font-semibold">Сума замовлення {formatUah(order.totalAmount ?? 0)}</p>
        {order.paymentMethod === 'iban' && ['new', 'accepted'].includes(order.status) && (
          <div className="space-y-2 text-sm">
            <h2 className="font-semibold">Реквізити для оплати</h2>
            <p>Отримувач: {OWNER_PAYMENT_DETAILS.recipient}</p>
            <p>ІПН: {OWNER_PAYMENT_DETAILS.edrpou}</p>
            <p>{OWNER_PAYMENT_DETAILS.bank}</p>
            <div className="flex flex-wrap items-center gap-2">
              <p className="break-all">IBAN: {OWNER_PAYMENT_DETAILS.iban}</p>
              <CopyTextButton value={OWNER_PAYMENT_DETAILS.iban} label="Копіювати IBAN" />
            </div>
            <p>Призначення платежу: {OWNER_PAYMENT_DETAILS.purpose}, замовлення {order.orderNumber}</p>
          </div>
        )}
        {order.paymentMethod === 'cod' && <p className="text-sm">Післяплата при отриманні</p>}
      </div>
      <Link href="/" className="underline">Повернутися до каталогу</Link>
    </section>
  )
}