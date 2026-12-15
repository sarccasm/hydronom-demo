import type { Metadata } from 'next'
import { LegalLayout } from '@/components/store/LegalLayout'
import { STORE_INFO } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Доставка й оплата',
  description: 'Доставка Новою Поштою по Україні, самовивіз у Чернівцях, оплата за реквізитами ФОП або післяплатою.',
}

export default function DeliveryPage() {
  return (
    <LegalLayout title="Доставка й оплата" showDraftNotice={false}>
      <h2 className="font-semibold text-[#14293D]">Доставка</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>
          <strong className="font-medium text-[#14293D]">Самовивіз у Чернівцях:</strong> {STORE_INFO.address}
          ({STORE_INFO.schedule}).
        </li>
        <li>
          <strong className="font-medium text-[#14293D]">По Україні:</strong> Нова Пошта у відділення,
          поштомат або кур&apos;єром за вказаною адресою. Місто й відділення обираються під час
          оформлення замовлення.
        </li>
      </ul>
      <h2 className="font-semibold text-[#14293D]">Оплата</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>На реквізити ФОП: після оформлення замовлення ви отримаєте реквізити на сторінці замовлення.</li>
        <li>Післяплата при отриманні в Новій Пошті.</li>
      </ul>
      <p>
        Якщо потрібна допомога із замовленням, зателефонуйте {STORE_INFO.phoneDisplay} або напишіть на{' '}
        {STORE_INFO.email}.
      </p>
    </LegalLayout>
  )
}
