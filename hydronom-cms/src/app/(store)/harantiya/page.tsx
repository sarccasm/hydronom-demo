import type { Metadata } from 'next'
import Link from 'next/link'
import { LegalLayout } from '@/components/store/LegalLayout'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Гарантія',
  description: 'Офіційна гарантія виробників на товари Hydronom.',
}

export default function WarrantyPage() {
  return (
    <LegalLayout title="Гарантія" showDraftNotice={false}>
      <p>
        На товари діє офіційна гарантія виробника. Гарантійний термін становить від 2 до 10 років
        залежно від категорії та бренду і вказаний у картці кожного товару. Перед відправкою кожен
        виріб оглядається на цілісність і комплектність.
      </p>
      <p>
        Умови обміну, повернення та гарантійних звернень описані на сторінці{' '}
        <Link href="/povernennya" className="underline hover:text-[#14293D]">«Обмін, повернення і гарантія»</Link>.
      </p>
    </LegalLayout>
  )
}
