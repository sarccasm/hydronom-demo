export const STORE_INFO = {
  brand: 'HYDRONOM',
  tagline: 'HYDRONOM · FOR LIFE',
  city: 'м. Чернівці',
  address: 'вул. Шухевича, 7, 58000',
  fullAddress: 'м. Чернівці, вул. Шухевича, 7',
  schedule: 'Пн–Пт 9:00–19:00, Сб 9:00–17:00, Нд — вихідний',
  phoneDisplay: '+38 (066) 505 59 56',
  phoneHref: 'tel:+380665055956',
  email: 'hydronom@hydronom.shop',
  instagramUrl: 'https://www.instagram.com/hydronom.shop',
  instagramHandle: '@hydronom.shop',
  googleMapsUrl: 'https://maps.app.goo.gl/qieWqozALbnFHHBKA',
  coordinates: { lat: 48.269485, lng: 25.915848 },
} as const

/**
 * Реквізити оплати. У публічному демо замість них заглушки, щоб ніхто не сплатив за умовний товар.
 * Умова стоїть прямо тут: збірка підставляє NEXT_PUBLIC_DEMO і викидає справжні значення з демо-файлів.
 */
export const OWNER_PAYMENT_DETAILS =
  process.env.NEXT_PUBLIC_DEMO === 'true'
    ? {
        recipient: 'ДЕМО (реквізити приховано)',
        edrpou: '0000000000',
        iban: 'не вказано в демо-версії',
        bank: 'демо-банк',
        mfo: '000000',
        purpose: 'Не оплачуйте: це демонстрація',
      }
    : {
        recipient: 'ШЕВЧЕНКО МАРІНА ВАСИЛІВНА',
        edrpou: '3017400907',
        iban: 'UA233563340000026005500126937',
        bank: 'Філія ЧЕРНІВЕЦЬКЕ ОУ АТ "ОЩАДБАНК"',
        mfo: '356334',
        purpose: 'Оплата за товар',
      }

/** Поки тексти оферти, конфіденційності й повернення не погоджені, на сторінках показується позначка. Після погодження поставте false. */
export const LEGAL_DRAFT_NOTICE = true

export const COLOR_SWATCHES: Record<string, string> = {
  Хром: '#D1D5DB',
  'Нержавіюча сталь': '#9CA3AF',
  'Чорний матовий': '#292E2B',
  Графіт: '#4B5563',
  Латунь: '#B59B6A',
  Білий: '#FFFFFF',
}

export function getColorHex(colorName: string): string {
  return COLOR_SWATCHES[colorName.trim()] ?? '#D6D8D5'
}

export function formatUah(amount: number): string {
  return `${amount.toLocaleString('uk-UA', { maximumFractionDigits: 2 })} ₴`
}

export function getStorePageUrl(prefix: '/c/' | '/product/', slug: string): string {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'
  return new URL(prefix + encodeURIComponent(slug), siteUrl).href
}