import type { Metadata } from 'next'
import { LegalLayout } from '@/components/store/LegalLayout'
import { OWNER_PAYMENT_DETAILS, STORE_INFO } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Публічна оферта',
  description: 'Умови купівлі товарів в інтернет-магазині Hydronom.',
}

export default function OfertaPage() {
  return (
    <LegalLayout title="Публічна оферта">
      <p>
        Цей документ визначає умови продажу товарів через інтернет-магазин Hydronom. Оформлення
        замовлення на сайті вважається прийняттям цих умов.
      </p>

      <h2 className="font-semibold text-[#292E2B]">1. Продавець</h2>
      <p>
        ФОП {OWNER_PAYMENT_DETAILS.recipient}, код {OWNER_PAYMENT_DETAILS.edrpou}. Адреса шоуруму:{' '}
        {STORE_INFO.fullAddress}. Телефон: {STORE_INFO.phoneDisplay}. Електронна пошта:{' '}
        {STORE_INFO.email}.
      </p>

      <h2 className="font-semibold text-[#292E2B]">2. Оформлення замовлення</h2>
      <p>
        Покупець формує кошик, вказує контактні дані, спосіб доставки й оплати та підтверджує
        замовлення. Після цього менеджер зв&apos;язується з покупцем для уточнення. Статус замовлення
        можна переглянути за персональним посиланням, яке відкривається після оформлення.
      </p>

      <h2 className="font-semibold text-[#292E2B]">3. Ціна і оплата</h2>
      <p>
        Ціни вказано в гривнях. Оплата можлива за реквізитами ФОП (переказ на IBAN) або
        післяплатою (накладений платіж у відділенні Нової пошти).
      </p>

      <h2 className="font-semibold text-[#292E2B]">4. Доставка</h2>
      <p>
        Доставка здійснюється Новою поштою: у відділення, поштомат або кур&apos;єром. Також можливий
        самовивіз із шоуруму в Чернівцях.
      </p>

      <h2 className="font-semibold text-[#292E2B]">5. Повернення і гарантія</h2>
      <p>
        Умови обміну, повернення та гарантії описано на окремій сторінці «Повернення».
      </p>
    </LegalLayout>
  )
}
