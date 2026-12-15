export type OrderStatus = 'new' | 'paid' | 'accepted' | 'shipped' | 'completed' | 'cancelled'
export type DeliveryType = 'branch' | 'postomat' | 'courier' | 'pickup'
export type PaymentMethod = 'cod' | 'iban'

export interface OrderItemSnapshot {
  productSku: string
  title: string
  color?: string | null
  quantity: number
  unitPrice: number
}

export interface OrderMessageView {
  id: number | string
  orderNumber: string
  customerLastName: string
  customerFirstName: string
  customerPhone: string
  deliveryType: DeliveryType
  city: string
  destination: string
  paymentMethod: PaymentMethod
  items: OrderItemSnapshot[]
  totalAmount: number
  status: OrderStatus
  ttn?: string | null
  comment?: string | null
}

export interface InlineButtonSpec {
  text: string
  callback_data: string
}

const DELIVERY_LABELS: Record<DeliveryType, string> = {
  branch: 'У відділення (Нова Пошта)',
  postomat: 'У поштомат (Нова Пошта)',
  courier: "Кур'єром (Нова Пошта)",
  pickup: 'Самовивіз із шоуруму (вул. Шухевича, 7)',
}

const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cod: 'Післяплата (накладений платіж)',
  iban: 'Оплата за реквізитами (IBAN)',
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: '🟡 Нове',
  paid: '💳 Оплату отримано',
  accepted: '🟡 Прийнято в роботу',
  shipped: '📦 Відправлено / ТТН',
  completed: '✅ Виконано',
  cancelled: '❌ Скасовано',
}

export function isFinalOrderStatus(status: OrderStatus): boolean {
  return status === 'completed' || status === 'cancelled'
}

export function getPrimaryNextStatus(
  currentStatus: OrderStatus,
  paymentMethod: PaymentMethod,
): Exclude<OrderStatus, 'new' | 'cancelled'> | null {
  if (isFinalOrderStatus(currentStatus)) return null

  if (paymentMethod === 'iban') {
    switch (currentStatus) {
      case 'new':
        return 'paid'
      case 'paid':
        return 'shipped'
      case 'shipped':
        return 'completed'
      default:
        return null
    }
  }

  switch (currentStatus) {
    case 'new':
      return 'accepted'
    case 'accepted':
      return 'shipped'
    case 'shipped':
      return 'completed'
    default:
      return null
  }
}

export function canTransitionOrderStatus(
  currentStatus: OrderStatus,
  targetStatus: OrderStatus,
  paymentMethod: PaymentMethod,
): boolean {
  if (isFinalOrderStatus(currentStatus)) return false
  const primary = getPrimaryNextStatus(currentStatus, paymentMethod)
  return targetStatus === 'cancelled' || targetStatus === primary
}

const BUTTON_LABELS: Record<Exclude<OrderStatus, 'new'>, string> = {
  paid: '💳 Оплату отримано',
  accepted: '🟡 Прийняти замовлення',
  shipped: '📦 Відправлено / ТТН',
  completed: '✅ Виконано',
  cancelled: '❌ Скасовано',
}

export function buildOrderInlineKeyboard(
  orderId: number | string,
  currentStatus: OrderStatus,
  paymentMethod: PaymentMethod,
): InlineButtonSpec[][] {
  if (isFinalOrderStatus(currentStatus)) return []
  const primary = getPrimaryNextStatus(currentStatus, paymentMethod)
  const row: InlineButtonSpec[] = []

  if (primary) {
    row.push({
      text: BUTTON_LABELS[primary],
      callback_data: `order:${orderId}:${primary}`,
    })
  }
  row.push({
    text: BUTTON_LABELS.cancelled,
    callback_data: `order:${orderId}:cancelled`,
  })

  return [row]
}

export function parseOrderCallbackData(
  raw: string,
): { orderId: string; nextStatus: OrderStatus } | null {
  const match = /^order:([A-Za-z0-9_-]+):(new|paid|accepted|shipped|completed|cancelled)$/.exec(raw)
  if (!match) return null
  return {
    orderId: match[1],
    nextStatus: match[2] as OrderStatus,
  }
}

export function parseOperatorIds(rawEnv: string | undefined): Set<string> {
  const set = new Set<string>()
  if (!rawEnv) return set
  for (const part of rawEnv.split(',')) {
    const trimmed = part.trim()
    if (trimmed) set.add(trimmed)
  }
  return set
}

/**
 * Чи може цей користувач у цьому чаті змінювати дані магазину через бота
 * (статуси замовлень, імпорт прайсу).
 *
 * Дозволено лише в робочому чаті TELEGRAM_CHAT_ID:
 * - якщо це група (ID починається з "-") — лише користувачам з ORDER_OPERATORS;
 * - якщо це особистий чат власника — лише самому власнику (або операторам зі списку).
 * Будь-які інші чати, зокрема особисті чати сторонніх людей з ботом, відхиляються.
 */
export function canChangeOrderStatus(
  chatId: string,
  userId: number | string,
  operators: ReadonlySet<string>,
  targetChatId: string,
): boolean {
  const c = chatId.trim()
  const u = String(userId).trim()
  const target = targetChatId.trim()
  if (!c || !u || !target) return false
  if (c !== target) return false
  if (operators.has(u)) return true
  return !c.startsWith('-') && c === u
}

function fmtMoney(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, '')
}

export function formatTelegramOrderMessage(entry: OrderMessageView): string {
  const heading =
    entry.status === 'new'
      ? `🛒 Нове замовлення ${entry.orderNumber}`
      : `Замовлення ${entry.orderNumber}`

  const itemLines = entry.items.map((item, idx) => {
    const colorSuffix = item.color ? ` (${item.color})` : ''
    return `${idx + 1}. [${item.productSku}] ${item.title}${colorSuffix} — ${item.quantity} шт. × ${fmtMoney(item.unitPrice)} ₴`
  })

  const lines: string[] = [
    heading,
    '',
    `Клієнт: ${entry.customerLastName} ${entry.customerFirstName}`,
    `Телефон: ${entry.customerPhone}`,
    `Доставка: ${DELIVERY_LABELS[entry.deliveryType]}`,
    `Місто: ${entry.city}`,
    `Відділення/Адреса: ${entry.destination}`,
    `Оплата: ${PAYMENT_LABELS[entry.paymentMethod]}`,
    ...(entry.ttn ? [`ТТН Нової Пошти: ${entry.ttn}`] : []),
    ...(entry.comment ? [`Коментар: ${entry.comment}`] : []),
    '',
    'Товари:',
    ...itemLines,
    `Разом: ${fmtMoney(entry.totalAmount)} ₴`,
    '',
    `Статус: ${STATUS_LABELS[entry.status]}`,
  ]

  if (entry.paymentMethod === 'iban' && entry.status === 'new') {
    lines.push('Очікується оплата на рахунок ФОП (IBAN).')
  }
  if (entry.status === 'completed') {
    lines.push('Клієнт: повідомте ТТН за вказаним телефоном.')
  }

  return lines.join('\n')
}
