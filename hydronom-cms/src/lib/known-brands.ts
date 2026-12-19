/**
 * Бренди, які зустрічаються в прайсах постачальників. Якщо в файлі немає колонки «Бренд»
 * (наприклад, звіт 1С), імпорт шукає один із цих брендів у кінці назви товару.
 * Бренди, що вже є в каталозі, додаються автоматично, тож новий бренд досить один раз створити в адмінці.
 */
export const KNOWN_BRANDS: readonly string[] = [
  'Corso',
  'Domino',
  'E.C.A',
  'Europroduct',
  'Fala',
  'Frap',
  'Gappo',
  'Globus Lux',
  'Grohe',
  'Haiba',
  'Imperial',
  'Invena',
  'Kroner',
  'Platinum',
  'Rea',
  'Slat',
  'Topaz',
  'Touch Z',
  'Venta',
  'Wezer',
  'Zerix',
]
