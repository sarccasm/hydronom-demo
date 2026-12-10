import {
  CatalogValidationError,
  type ProductCatalog,
  type ResolvedOrderItem,
} from './catalog.ts';

export type DeliveryType = 'branch' | 'postomat' | 'courier';
export type PaymentMethod = 'cod' | 'iban';

export interface OrderCustomerInput {
  phone: string;
  lastName: string;
  firstName: string;
}

export interface OrderDeliveryInput {
  type: DeliveryType;
  city: string;
  destination: string;
}

export interface OrderPaymentInput {
  method: PaymentMethod;
}

export interface OrderCartItemInput {
  productId: string;
  quantity: number;
}

export interface CreateOrderRequest {
  requestKey?: string;
  customer: OrderCustomerInput;
  delivery: OrderDeliveryInput;
  payment: OrderPaymentInput;
  items: OrderCartItemInput[];
}

export interface ValidatedOrder {
  requestKey: string | null;
  customer: OrderCustomerInput;
  delivery: OrderDeliveryInput;
  payment: OrderPaymentInput;
  items: ResolvedOrderItem[];
  totalAmount: number;
}

export class OrderValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderValidationError';
  }
}

const VALID_DELIVERY_TYPES = new Set<string>(['branch', 'postomat', 'courier']);
const VALID_PAYMENT_METHODS = new Set<string>(['cod', 'iban']);

// Кириличні літери (укр. включно з ґ/є/і/ї), апострофи, дефіс і пробіл; щонайменше одна кирилична літера
const CYRILLIC_NAME_REGEX = /^(?=.*[А-ЯІЇЄҐа-яіїєґЁё])[А-ЯІЇЄҐа-яіїєґЁё'’ʼ\- ]+$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Очищує номер телефону від пробілів, дужок і дефісів та перевіряє формат +380XXXXXXXXX.
 */
export function normalizeUkrainianPhone(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new OrderValidationError('Поле customer.phone має бути рядком у форматі +380XXXXXXXXX.');
  }
  const cleaned = raw.replace(/[\s()-]/g, '');
  if (!/^\+380\d{9}$/.test(cleaned)) {
    throw new OrderValidationError(
      'Невірний формат телефону. Очікується український номер +380XXXXXXXXX.',
    );
  }
  return cleaned;
}

export function validateCyrillicName(raw: unknown, fieldLabel: string): string {
  if (typeof raw !== 'string') {
    throw new OrderValidationError(`Поле ${fieldLabel} є обов'язковим і має бути рядком.`);
  }
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    throw new OrderValidationError(`Поле ${fieldLabel} не може бути порожнім.`);
  }
  if (trimmed.length > 80) {
    throw new OrderValidationError(`Поле ${fieldLabel} занадто довге.`);
  }
  if (!CYRILLIC_NAME_REGEX.test(trimmed)) {
    throw new OrderValidationError(`Поле ${fieldLabel} має містити ім'я або прізвище кирилицею.`);
  }
  return trimmed;
}

function validateNonEmptyText(raw: unknown, fieldLabel: string, maxLength = 250): string {
  if (typeof raw !== 'string') {
    throw new OrderValidationError(`Поле ${fieldLabel} є обов'язковим і має бути рядком.`);
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new OrderValidationError(`Поле ${fieldLabel} не може бути порожнім.`);
  }
  if (trimmed.length > maxLength) {
    throw new OrderValidationError(`Поле ${fieldLabel} перевищує максимально допустиму довжину.`);
  }
  return trimmed;
}

export function validateOrderPayload(payload: unknown, catalog: ProductCatalog): ValidatedOrder {
  if (!isPlainObject(payload)) {
    throw new OrderValidationError('Тіло запиту має бути JSON-об’єктом.');
  }

  let requestKey: string | null = null;
  if (payload.requestKey !== undefined && payload.requestKey !== null) {
    if (typeof payload.requestKey !== 'string') {
      throw new OrderValidationError('Поле requestKey має бути рядком.');
    }
    const trimmedKey = payload.requestKey.trim();
    if (trimmedKey.length > 128) {
      throw new OrderValidationError('Поле requestKey не може перевищувати 128 символів.');
    }
    requestKey = trimmedKey || null;
  }

  // Блок 1: Контактні дані (customer)
  if (!isPlainObject(payload.customer)) {
    throw new OrderValidationError('Відсутній або некоректний блок customer.');
  }
  const phone = normalizeUkrainianPhone(payload.customer.phone);
  const lastName = validateCyrillicName(payload.customer.lastName, 'customer.lastName');
  const firstName = validateCyrillicName(payload.customer.firstName, 'customer.firstName');

  // Блок 2: Доставка Нова Пошта (delivery)
  if (!isPlainObject(payload.delivery)) {
    throw new OrderValidationError('Відсутній або некоректний блок delivery.');
  }
  const rawDeliveryType = payload.delivery.type;
  if (typeof rawDeliveryType !== 'string' || !VALID_DELIVERY_TYPES.has(rawDeliveryType)) {
    throw new OrderValidationError(
      "Поле delivery.type має бути одним із значень: 'branch', 'postomat' або 'courier'.",
    );
  }
  const deliveryType = rawDeliveryType as DeliveryType;
  const city = validateNonEmptyText(payload.delivery.city, 'delivery.city', 160);
  const destination = validateNonEmptyText(payload.delivery.destination, 'delivery.destination', 300);

  // Блок 3: Оплата (payment)
  if (!isPlainObject(payload.payment)) {
    throw new OrderValidationError('Відсутній або некоректний блок payment.');
  }
  const rawPaymentMethod = payload.payment.method;
  if (typeof rawPaymentMethod !== 'string' || !VALID_PAYMENT_METHODS.has(rawPaymentMethod)) {
    throw new OrderValidationError("Поле payment.method має бути 'cod' або 'iban'.");
  }
  const paymentMethod = rawPaymentMethod as PaymentMethod;

  // Кошик (items)
  if (!Array.isArray(payload.items) || payload.items.length === 0) {
    throw new OrderValidationError('Поле items має бути непорожнім масивом товарів.');
  }

  const cartItems: OrderCartItemInput[] = payload.items.map((rawItem, idx) => {
    if (!isPlainObject(rawItem)) {
      throw new OrderValidationError(`Елемент items[${idx}] має бути об'єктом.`);
    }
    const productId = validateNonEmptyText(rawItem.productId, `items[${idx}].productId`, 80);
    const quantity = rawItem.quantity;
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) {
      throw new OrderValidationError(
        `Поле items[${idx}].quantity має бути цілим числом >= 1.`,
      );
    }
    if (quantity > 10_000) {
      throw new OrderValidationError(`Поле items[${idx}].quantity перевищує допустимий ліміт.`);
    }
    return { productId, quantity };
  });

  try {
    const resolved = catalog.resolveOrderItems(cartItems);
    return {
      requestKey,
      customer: { phone, lastName, firstName },
      delivery: { type: deliveryType, city, destination },
      payment: { method: paymentMethod },
      items: resolved.items,
      totalAmount: resolved.totalAmount,
    };
  } catch (err) {
    if (err instanceof CatalogValidationError) {
      throw new OrderValidationError(err.message);
    }
    throw err;
  }
}
