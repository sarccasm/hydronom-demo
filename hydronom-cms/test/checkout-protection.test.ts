import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getClientIp, SlidingWindowLimiter } from '../src/lib/rate-limit.ts'
import { aggregateItemQuantities } from '../src/lib/order-stock.ts'
import { unpaidOrderCutoff } from '../src/lib/order-maintenance.ts'

describe('SlidingWindowLimiter', () => {
  it('блокує після ліміту і відпускає після вікна', () => {
    const l = new SlidingWindowLimiter(2, 1000)
    assert.equal(l.retryAfterMs('ip', 0), 0)
    l.record('ip', 0)
    l.record('ip', 100)
    assert.equal(l.retryAfterMs('ip', 200), 800)
    assert.equal(l.retryAfterMs('other', 200), 0)
    assert.equal(l.retryAfterMs('ip', 1001), 0)
  })

  it('ліміт 0 вимикає обмеження', () => {
    const l = new SlidingWindowLimiter(0, 1000)
    l.record('ip', 0)
    assert.equal(l.retryAfterMs('ip', 1), 0)
  })
})

describe('getClientIp', () => {
  it('без TRUST_PROXY не довіряє заголовкам (захист від підробки IP)', () => {
    assert.equal(getClientIp(new Headers({ 'x-forwarded-for': '9.9.9.9' }), false), 'unknown')
    assert.equal(getClientIp(new Headers({ 'x-real-ip': '5.6.7.8' }), false), 'unknown')
  })

  it('з TRUST_PROXY бере останній IP з x-forwarded-for', () => {
    assert.equal(getClientIp(new Headers({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' }), true), '10.0.0.1')
    assert.equal(getClientIp(new Headers({ 'x-real-ip': '5.6.7.8' }), true), '5.6.7.8')
    assert.equal(getClientIp(new Headers(), true), 'unknown')
  })
})

describe('aggregateItemQuantities', () => {
  it('сумує повтори й пропускає некоректні позиції', () => {
    const m = aggregateItemQuantities([
      { productSku: 'A-1', quantity: 2 },
      { productSku: 'A-1', quantity: 1 },
      { productSku: 'B', quantity: 0 },
      { productSku: '', quantity: 3 },
    ])
    assert.deepEqual(Object.fromEntries(m), { 'A-1': 3 })
  })
})

describe('unpaidOrderCutoff', () => {
  it('за замовчуванням 48 годин, 0 вимикає', () => {
    const now = Date.UTC(2026, 0, 3)
    assert.equal(unpaidOrderCutoff(now, {})?.getTime(), now - 48 * 3_600_000)
    assert.equal(unpaidOrderCutoff(now, { UNPAID_IBAN_ORDER_TTL_HOURS: '0' }), null)
    assert.equal(unpaidOrderCutoff(now, { UNPAID_IBAN_ORDER_TTL_HOURS: '12' })?.getTime(), now - 12 * 3_600_000)
  })
})
