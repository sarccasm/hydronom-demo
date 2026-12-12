import type { ResolvedOrderItem } from './catalog.ts';
import type { DeliveryType, PaymentMethod } from './order.ts';

export type OrderStatus = 'new' | 'paid' | 'accepted' | 'shipped' | 'completed' | 'cancelled';

export interface OrderRecordView {
  id: number;
  phone: string;
  lastName: string;
  firstName: string;
  deliveryType: DeliveryType;
  city: string;
  destination: string;
  paymentMethod: PaymentMethod;
  items: ResolvedOrderItem[];
  totalAmount: number;
  status: OrderStatus;
}

export interface InlineButtonSpec {
  text: string;
  callback_data: string;
}

const DELIVERY_TYPE_LABELS: Record<DeliveryType, string> = {
  branch: 'У відділення',
  postomat: 'У поштомат',
  courier: "Кур'єром",
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: 'Післяплата (накладений платіж)',
  iban: 'Оплата за реквізитами (IBAN)',
};

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: '🟡 Нове',
  paid: '💳 Оплату отримано',
  accepted: '🟡 Прийнято в роботу',
  shipped: '📦 Відправлено / ТТН',
  completed: '✅ Виконано',
  cancelled: '❌ Скасовано',
};

const NEXT_BUTTON_LABELS: Record<Exclude<OrderStatus, 'new'>, string> = {
  paid: '💳 Оплату отримано',
  accepted: '🟡 Прийняти замовлення',
  shipped: '📦 Відправлено / ТТН',
  completed: '✅ Виконано',
  cancelled: '❌ Скасовано',
};

const ALL_STATUSES = new Set<string>([
  'new',
  'paid',
  'accepted',
  'shipped',
  'completed',
  'cancelled',
]);

export function isOrderStatus(value: string): value is OrderStatus {
  return ALL_STATUSES.has(value);
}

export function isFinalOrderStatus(status: OrderStatus): boolean {
  return status === 'completed' || status === 'cancelled';
}

/**
 * Повертає наступний основний статус за бізнес-процесом для обраного способу оплати,
 * або null, якщо поточний статус уже фінальний.
 */
export function getPrimaryNextStatus(
  currentStatus: OrderStatus,
  paymentMethod: PaymentMethod,
): Exclude<OrderStatus, 'new' | 'cancelled'> | null {
  if (isFinalOrderStatus(currentStatus)) {
    return null;
  }

  if (paymentMethod === 'iban') {
    switch (currentStatus) {
      case 'new':
        return 'paid';
      case 'paid':
        return 'shipped';
      case 'shipped':
        return 'completed';
      default:
        return null;
    }
  }

  // paymentMethod === 'cod'
  switch (currentStatus) {
    case 'new':
      return 'accepted';
    case 'accepted':
      return 'shipped';
    case 'shipped':
      return 'completed';
    default:
      return null;
  }
}

/**
 * Повертає всі дозволені переходи зі статусу (основний крок + скасування).
 */
export function getAllowedNextStatuses(
  currentStatus: OrderStatus,
  paymentMethod: PaymentMethod,
): OrderStatus[] {
  if (isFinalOrderStatus(currentStatus)) {
    return [];
  }
  const primary = getPrimaryNextStatus(currentStatus, paymentMethod);
  return primary ? [primary, 'cancelled'] : ['cancelled'];
}

export function canTransitionOrderStatus(
  currentStatus: OrderStatus,
  targetStatus: OrderStatus,
  paymentMethod: PaymentMethod,
): boolean {
  return getAllowedNextStatuses(currentStatus, paymentMethod).includes(targetStatus);
}

export function buildOrderInlineKeyboard(
  orderId: number,
  currentStatus: OrderStatus,
  paymentMethod: PaymentMethod,
): InlineButtonSpec[][] {
  if (isFinalOrderStatus(currentStatus)) {
    return [];
  }

  const primary = getPrimaryNextStatus(currentStatus, paymentMethod);
  const row: InlineButtonSpec[] = [];

  if (primary) {
    row.push({
      text: NEXT_BUTTON_LABELS[primary],
      callback_data: `order:${orderId}:${primary}`,
    });
  }

  row.push({
    text: NEXT_BUTTON_LABELS.cancelled,
    callback_data: `order:${orderId}:cancelled`,
  });

  return [row];
}

export interface ParsedOrderCallback {
  orderId: number;
  nextStatus: OrderStatus;
}

export function parseOrderCallbackData(data: string): ParsedOrderCallback | null {
  const match = /^order:(\d+):([a-z]+)$/.exec(data);
  if (!match) return null;

  const orderId = Number(match[1]);
  const statusStr = match[2];
  if (!Number.isSafeInteger(orderId) || orderId < 1 || !isOrderStatus(statusStr)) {
    return null;
  }

  return {
    orderId,
    nextStatus: statusStr,
  };
}

export function parseOperatorIds(rawEnv: string | undefined): Set<string> {
  const set = new Set<string>();
  if (!rawEnv) return set;

  for (const part of rawEnv.split(',')) {
    const trimmed = part.trim();
    if (trimmed) {
      set.add(trimmed);
    }
  }
  return set;
}

/**
 * Перевірка прав зміни статусу замовлення.
 * Дозволено лише в робочому чаті TELEGRAM_CHAT_ID:
 * - у груповому чаті — лише користувачам зі списку ORDER_OPERATORS;
 * - в особистому робочому чаті — власнику цього чату (або операторам).
 * Будь-які інші чати, зокрема особисті чати сторонніх людей з ботом, відхиляються.
 */
export function canChangeOrderStatus(
  chatId: string,
  userId: number | string,
  operators: ReadonlySet<string>,
  targetChatId: string,
): boolean {
  const normalizedChatId = chatId.trim();
  const normalizedUserId = String(userId).trim();
  const normalizedTarget = targetChatId.trim();
  if (!normalizedChatId || !normalizedUserId || !normalizedTarget) {
    return false;
  }
  if (normalizedChatId !== normalizedTarget) {
    return false;
  }
  if (operators.has(normalizedUserId)) {
    return true;
  }
  return !normalizedChatId.startsWith('-') && normalizedUserId === normalizedChatId;
}

export function formatMoneyAmount(amount: number): string {
  if (Number.isInteger(amount)) {
    return String(amount);
  }
  return amount.toFixed(2).replace(/\.?0+$/, '');
}

export function formatOrderNumber(id: number): string {
  return String(id).padStart(4, '0');
}

export function formatOrderMessage(entry: OrderRecordView): string {
  const paddedNumber = formatOrderNumber(entry.id);
  const heading =
    entry.status === 'new'
      ? `🛒 Нове замовлення №${paddedNumber}`
      : `Замовлення №${paddedNumber}`;

  const itemLines = entry.items.map(
    (item, index) =>
      `${index + 1}. [${item.productId}] ${item.title} — ${item.quantity} шт. × ${formatMoneyAmount(item.price)} ₴`,
  );

  const lines: string[] = [
    heading,
    '',
    `Клієнт: ${entry.lastName} ${entry.firstName}`,
    `Телефон: ${entry.phone}`,
    `Доставка (Нова Пошта): ${DELIVERY_TYPE_LABELS[entry.deliveryType]}`,
    `Місто: ${entry.city}`,
    `Відділення/Адреса: ${entry.destination}`,
    `Оплата: ${PAYMENT_METHOD_LABELS[entry.paymentMethod]}`,
    '',
    'Товари:',
    ...itemLines,
    `Разом: ${formatMoneyAmount(entry.totalAmount)} ₴`,
    '',
    `Статус: ${STATUS_LABELS[entry.status]}`,
  ];

  if (entry.paymentMethod === 'iban' && entry.status === 'new') {
    lines.push('Очікується оплата на рахунок ФОП (IBAN).');
  }

  if (entry.status === 'shipped') {
    lines.push('Клієнт: повідомте ТТН за вказаним телефоном.');
  }

  return lines.join('\n');
}
