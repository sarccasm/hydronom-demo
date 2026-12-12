import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { canChangeOrderStatus, parseOperatorIds } from '../src/lib/order-format.ts'

describe('canChangeOrderStatus (Telegram)', () => {
  const ops = parseOperatorIds('111, 222')

  it('відхиляє будь-який чат, крім робочого TELEGRAM_CHAT_ID', () => {
    // Сторонній користувач пише боту в особисті: chatId === userId
    assert.equal(canChangeOrderStatus('999', 999, ops, '-100500'), false)
    assert.equal(canChangeOrderStatus('999', 999, ops, '555'), false)
    // Навіть оператор не може діяти з іншого чату
    assert.equal(canChangeOrderStatus('111', 111, ops, '-100500'), false)
  })

  it('у робочій групі дозволяє лише операторів', () => {
    assert.equal(canChangeOrderStatus('-100500', 111, ops, '-100500'), true)
    assert.equal(canChangeOrderStatus('-100500', 333, ops, '-100500'), false)
    assert.equal(canChangeOrderStatus('-100500', 333, new Set(), '-100500'), false)
  })

  it('в особистому робочому чаті дозволяє власника', () => {
    assert.equal(canChangeOrderStatus('555', 555, new Set(), '555'), true)
  })

  it('без TELEGRAM_CHAT_ID нічого не дозволяє', () => {
    assert.equal(canChangeOrderStatus('555', 555, ops, ''), false)
  })
})
