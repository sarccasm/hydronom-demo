import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildOrderInlineKeyboard,
  canTransitionOrderStatus,
  formatTelegramOrderMessage,
  getPrimaryNextStatus,
  parseOrderCallbackData,
  type OrderMessageView,
  type OrderStatus,
} from '../src/lib/order-format.ts'
import { slugifyUa } from '../src/lib/slugify.ts'

describe('кроки статусу замовлення', () => {
  const walk = (method: 'iban' | 'cod') => {
    const steps: OrderStatus[] = ['new']
    for (let next = getPrimaryNextStatus('new', method); next; next = getPrimaryNextStatus(next, method)) {
      steps.push(next)
    }
    return steps
  }

  it('IBAN проходить через оплату, післяплата через підтвердження', () => {
    assert.deepEqual(walk('iban'), ['new', 'paid', 'shipped', 'completed'])
    assert.deepEqual(walk('cod'), ['new', 'accepted', 'shipped', 'completed'])
  })

  it('не можна відправити неоплачене IBAN-замовлення або пропустити крок', () => {
    assert.equal(canTransitionOrderStatus('new', 'shipped', 'iban'), false)
    assert.equal(canTransitionOrderStatus('new', 'completed', 'cod'), false)
  })

  it('скасувати можна до завершення, а завершене й скасоване не змінюються', () => {
    assert.equal(canTransitionOrderStatus('shipped', 'cancelled', 'cod'), true)
    assert.equal(canTransitionOrderStatus('completed', 'cancelled', 'cod'), false)
    assert.equal(canTransitionOrderStatus('cancelled', 'accepted', 'cod'), false)
  })
})

describe('кнопки замовлення в Telegram', () => {
  it('кожна кнопка розбирається назад у той самий статус', () => {
    const [row] = buildOrderInlineKeyboard(42, 'new', 'iban')
    assert.deepEqual(row.map((button) => parseOrderCallbackData(button.callback_data)), [
      { orderId: '42', nextStatus: 'paid' },
      { orderId: '42', nextStatus: 'cancelled' },
    ])
  })

  it('завершене замовлення не має кнопок', () => {
    assert.deepEqual(buildOrderInlineKeyboard(42, 'completed', 'cod'), [])
  })

  it('чужі або зіпсовані дані кнопки відхиляються', () => {
    for (const raw of ['', 'order:42', 'order:42:refunded', 'order:4 2:paid', 'x:order:42:paid']) {
      assert.equal(parseOrderCallbackData(raw), null, raw)
    }
  })
})

describe('повідомлення про замовлення в Telegram', () => {
  const order: OrderMessageView = {
    id: 1,
    orderNumber: '№0001',
    customerLastName: 'Петренко',
    customerFirstName: 'Олена',
    customerPhone: '+380000000001',
    deliveryType: 'branch',
    city: 'м. Чернівці',
    destination: 'Відділення №1',
    paymentMethod: 'iban',
    items: [{ productSku: 'T-1', title: 'Змішувач', color: 'Чорний', quantity: 2, unitPrice: 1500.5 }],
    totalAmount: 3001,
    status: 'new',
  }

  it('містить усе, що потрібно менеджеру', () => {
    const text = formatTelegramOrderMessage(order)
    for (const part of [
      'Нове замовлення №0001',
      'Петренко Олена',
      '+380000000001',
      'м. Чернівці',
      'Відділення №1',
      '[T-1] Змішувач (Чорний) — 2 шт. × 1500.5 ₴',
      'Разом: 3001 ₴',
      'Очікується оплата',
    ]) {
      assert.ok(text.includes(part), part)
    }
  })

  it('показує ТТН і коментар лише коли вони є', () => {
    assert.doesNotMatch(formatTelegramOrderMessage(order), /ТТН|Коментар/)
    const text = formatTelegramOrderMessage({ ...order, status: 'shipped', ttn: '2045', comment: 'Подзвоніть' })
    assert.match(text, /ТТН Нової Пошти: 2045/)
    assert.match(text, /Коментар: Подзвоніть/)
    assert.doesNotMatch(text, /Очікується оплата/)
  })
})

describe('slugifyUa', () => {
  it('робить адресу латиницею без зайвих дефісів', () => {
    assert.equal(slugifyUa('  Змішувач «Їжак» 24 кВт! '), 'zmishuvach-yizhak-24-kvt')
    assert.equal(slugifyUa('«»'), 'item')
  })
})
