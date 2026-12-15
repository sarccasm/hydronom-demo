import type { Metadata } from 'next'
import { LegalLayout } from '@/components/store/LegalLayout'
import { STORE_INFO } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Обмін, повернення і гарантія',
  description: 'Умови обміну, повернення та гарантії товарів Hydronom.',
}

export default function ReturnsPage() {
  return (
    <LegalLayout title="Обмін, повернення і гарантія">
      <h2 className="font-semibold text-[#14293D]">Обмін і повернення</h2>
      <p>
        Обмін або повернення товару можливі протягом 14 днів від отримання за умови збереження
        товарного вигляду та пакування. Щоб оформити обмін чи повернення, напишіть на{' '}
        {STORE_INFO.email} або зателефонуйте за номером {STORE_INFO.phoneDisplay}.
      </p>

      <h2 className="font-semibold text-[#14293D]">Гарантія</h2>
      <p>
        Гарантійний термін становить від 2 до 10 років залежно від категорії та бренду і вказаний
        у картці товару. Перед відправкою кожен виріб оглядається на цілісність і комплектність.
      </p>
    </LegalLayout>
  )
}
