/**
 * Замовлення, які покупець зробив з цього браузера. Кабінет без пароля: запис зберігає лише номер,
 * суму й приватне посилання на сторінку замовлення (воно вже є єдиним доступом до замовлення).
 */
export interface SavedOrder {
  token: string
  number: string
  total: number
  date: string
}

export const MY_ORDERS_KEY = 'hydronom-my-orders'
const MAX_SAVED = 20

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

export function readSavedOrders(storage: StorageLike | null | undefined): SavedOrder[] {
  if (!storage) return []
  try {
    const parsed: unknown = JSON.parse(storage.getItem(MY_ORDERS_KEY) ?? '[]')
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is SavedOrder =>
        Boolean(item) &&
        typeof item.token === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(item.token) &&
        typeof item.number === 'string' &&
        typeof item.total === 'number' &&
        typeof item.date === 'string',
    )
  } catch {
    return []
  }
}

export function saveOrder(storage: StorageLike | null | undefined, order: SavedOrder): SavedOrder[] {
  const next = [order, ...readSavedOrders(storage).filter((item) => item.token !== order.token)].slice(0, MAX_SAVED)
  try {
    storage?.setItem(MY_ORDERS_KEY, JSON.stringify(next))
  } catch {
    /* сховище недоступне: замовлення все одно відкриється за посиланням */
  }
  return next
}
