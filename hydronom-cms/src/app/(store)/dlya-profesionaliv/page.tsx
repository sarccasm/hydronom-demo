import type { Metadata } from 'next'
import { LegalLayout } from '@/components/store/LegalLayout'
import { STORE_INFO } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Для професіоналів і гуртові умови',
  description: 'Співпраця з монтажниками, дизайнерами та компаніями: підбір систем і індивідуальні умови.',
}

export default function ProfessionalsPage() {
  return (
    <LegalLayout title="Для професіоналів" showDraftNotice={false}>
      <p>
        Працюємо з монтажними бригадами, дизайнерами інтер&apos;єру та компаніями. Допоможемо підібрати
        обладнання під ваш проєкт і порахувати комплектацію за специфікацією.
      </p>
      <p>
        Умови співпраці та гуртові ціни обговорюємо індивідуально: зателефонуйте{' '}
        <a href={STORE_INFO.phoneHref} className="underline hover:text-[#14293D]">{STORE_INFO.phoneDisplay}</a>{' '}
        або напишіть на <a href={`mailto:${STORE_INFO.email}`} className="underline hover:text-[#14293D]">{STORE_INFO.email}</a>.
      </p>
    </LegalLayout>
  )
}
