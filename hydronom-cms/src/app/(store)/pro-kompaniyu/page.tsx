import type { Metadata } from 'next'
import { LegalLayout } from '@/components/store/LegalLayout'
import { STORE_INFO } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Про компанію',
  description: 'Hydronom: магазин сантехніки, опалення та інженерних систем у Чернівцях.',
}

export default function AboutPage() {
  return (
    <LegalLayout title="Про компанію" showDraftNotice={false}>
      <p>
        Hydronom For Life: магазин сантехніки, опалення та інженерних систем у Чернівцях. Допомагаємо
        приватним клієнтам, дизайнерам і монтажникам підібрати обладнання так, щоб кожна деталь
        поєднувалася за стилем, характеристиками й бюджетом.
      </p>
      <h2 className="font-semibold text-[#14293D]">Що ми пропонуємо</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>Сантехніку для ванної кімнати: змішувачі, унітази й інсталяції, душові системи, ванни, меблі.</li>
        <li>Опалення, водопостачання, каналізацію, теплу підлогу.</li>
        <li>Насоси, системи водоочищення та автоматику.</li>
      </ul>
      <h2 className="font-semibold text-[#14293D]">Шоурум у Чернівцях</h2>
      <p>
        У шоурумі на {STORE_INFO.address} можна наживо оцінити вироби й отримати консультацію.
        Графік роботи: {STORE_INFO.schedule}.
      </p>
    </LegalLayout>
  )
}
