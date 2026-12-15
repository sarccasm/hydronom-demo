import type { Metadata } from 'next'
import { LegalLayout } from '@/components/store/LegalLayout'
import { STORE_INFO } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Політика конфіденційності',
  description: 'Які персональні дані збирає інтернет-магазин Hydronom і як ними користуються.',
}

export default function PrivacyPage() {
  return (
    <LegalLayout title="Політика конфіденційності">
      <h2 className="font-semibold text-[#292E2B]">Які дані ми збираємо</h2>
      <p>
        Під час оформлення замовлення ми отримуємо прізвище, ім&apos;я, номер телефону, місто, адресу
        або відділення Нової пошти, спосіб оплати та доставки, а також коментар до замовлення.
        Кошик і список обраного зберігаються лише у вашому браузері.
      </p>

      <h2 className="font-semibold text-[#292E2B]">Навіщо ми їх використовуємо</h2>
      <p>
        Щоб обробити замовлення, доставити його і зв&apos;язатися з вами щодо замовлення.
      </p>

      <h2 className="font-semibold text-[#292E2B]">Кому передаються дані</h2>
      <p>
        Дані доступні працівникам магазину з доступом до CRM. Для доставки інформація передається
        Новій пошті. Нові замовлення надсилаються в закритий робочий чат Telegram, де їх бачать
        оператори магазину. Шрифти завантажуються із сервісу Google Fonts.
      </p>

      <h2 className="font-semibold text-[#292E2B]">Як довго зберігаємо</h2>
      <p>
        Дані замовлень зберігаються в базі магазину, поки вони потрібні для обліку та гарантійних
        зобов&apos;язань.
      </p>

      <h2 className="font-semibold text-[#292E2B]">Ваші права</h2>
      <p>
        Ви можете запитати, які дані про вас є, попросити їх виправити або видалити. Для цього
        напишіть на {STORE_INFO.email} або зателефонуйте за номером {STORE_INFO.phoneDisplay}.
      </p>
    </LegalLayout>
  )
}
