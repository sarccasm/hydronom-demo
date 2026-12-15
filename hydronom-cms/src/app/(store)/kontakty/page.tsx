import type { Metadata } from 'next'
import { LegalLayout } from '@/components/store/LegalLayout'
import { STORE_INFO } from '@/lib/store-config'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Контакти',
  description: 'Магазин Hydronom у Чернівцях: адреса, телефон, графік роботи.',
}

export default function ContactsPage() {
  return (
    <LegalLayout title="Контакти" showDraftNotice={false}>
      <dl className="space-y-3">
        <div>
          <dt className="font-semibold text-[#14293D]">Адреса</dt>
          <dd>{STORE_INFO.fullAddress}, {STORE_INFO.address.replace('вул. Шухевича, 7, ', '')}</dd>
        </div>
        <div>
          <dt className="font-semibold text-[#14293D]">Графік роботи</dt>
          <dd>{STORE_INFO.schedule}</dd>
        </div>
        <div>
          <dt className="font-semibold text-[#14293D]">Телефон</dt>
          <dd><a href={STORE_INFO.phoneHref} className="underline hover:text-[#14293D]">{STORE_INFO.phoneDisplay}</a></dd>
        </div>
        <div>
          <dt className="font-semibold text-[#14293D]">Email</dt>
          <dd><a href={`mailto:${STORE_INFO.email}`} className="underline hover:text-[#14293D]">{STORE_INFO.email}</a></dd>
        </div>
        <div>
          <dt className="font-semibold text-[#14293D]">Instagram</dt>
          <dd>
            <a href={STORE_INFO.instagramUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-[#14293D]">
              {STORE_INFO.instagramHandle}
            </a>
          </dd>
        </div>
      </dl>
      <p>
        <a href={STORE_INFO.googleMapsUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-[#3C7BA3] hover:underline">
          Відкрити на Google Картах →
        </a>
      </p>
    </LegalLayout>
  )
}
