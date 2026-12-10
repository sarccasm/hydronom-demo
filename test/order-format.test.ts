import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildOrderInlineKeyboard,
  canChangeOrderStatus,
  canTransitionOrderStatus,
  formatOrderMessage,
  parseOperatorIds,
  parseOrderCallbackData,
  type OrderRecordView,
} from '../src/order-format.ts';

const sampleOrderBase: OrderRecordView = {
  id: 1,
  phone: '+380665055956',
  lastName: 'Шевченко',
  firstName: 'Маріна',
  deliveryType: 'branch',
  city: 'Чернівці',
  destination: 'Відділення №7',
  paymentMethod: 'iban',
  items: [
    {
      productId: 'HD-1042',
      title: 'Змішувач для умивальника Nord',
      quantity: 2,
      price: 500,
    },
  ],
  totalAmount: 1000,
  status: 'new',
};

describe('Order Formatting, State Machine & Permissions (src/order-format.ts)', () => {
  it('enforces IBAN state transitions: new -> paid -> shipped -> completed (+ cancelled)', () => {
    assert.equal(canTransitionOrderStatus('new', 'paid', 'iban'), true);
    assert.equal(canTransitionOrderStatus('new', 'accepted', 'iban'), false);
    assert.equal(canTransitionOrderStatus('paid', 'shipped', 'iban'), true);
    assert.equal(canTransitionOrderStatus('shipped', 'completed', 'iban'), true);
    assert.equal(canTransitionOrderStatus('paid', 'cancelled', 'iban'), true);
    assert.equal(canTransitionOrderStatus('completed', 'cancelled', 'iban'), false);

    const kbNew = buildOrderInlineKeyboard(7, 'new', 'iban');
    assert.deepEqual(kbNew, [
      [
        { text: '💳 Оплату отримано', callback_data: 'order:7:paid' },
        { text: '❌ Скасовано', callback_data: 'order:7:cancelled' },
      ],
    ]);

    assert.deepEqual(buildOrderInlineKeyboard(7, 'completed', 'iban'), []);
    assert.deepEqual(buildOrderInlineKeyboard(7, 'cancelled', 'iban'), []);
  });

  it('enforces COD state transitions: new -> accepted -> shipped -> completed (+ cancelled)', () => {
    assert.equal(canTransitionOrderStatus('new', 'accepted', 'cod'), true);
    assert.equal(canTransitionOrderStatus('new', 'paid', 'cod'), false);
    assert.equal(canTransitionOrderStatus('accepted', 'shipped', 'cod'), true);
    assert.equal(canTransitionOrderStatus('shipped', 'completed', 'cod'), true);
    assert.equal(canTransitionOrderStatus('accepted', 'cancelled', 'cod'), true);
    assert.equal(canTransitionOrderStatus('cancelled', 'accepted', 'cod'), false);

    const kbNewCod = buildOrderInlineKeyboard(12, 'new', 'cod');
    assert.deepEqual(kbNewCod, [
      [
        { text: '🟡 Прийняти замовлення', callback_data: 'order:12:accepted' },
        { text: '❌ Скасовано', callback_data: 'order:12:cancelled' },
      ],
    ]);

    const parsed = parseOrderCallbackData('order:12:accepted');
    assert.deepEqual(parsed, { orderId: 12, nextStatus: 'accepted' });
    assert.equal(parseOrderCallbackData('order:abc:paid'), null);
    assert.equal(parseOrderCallbackData('order:12:unknown'), null);
  });

  it('formats message header, IBAN note on new, and TTN reminder on completed', () => {
    const newIbanText = formatOrderMessage(sampleOrderBase);
    assert.match(newIbanText, /^🛒 Нове замовлення №0001/);
    assert.match(newIbanText, /1\. \[HD-1042\] Змішувач для умивальника Nord — 2 шт\. × 500 ₴/);
    assert.match(newIbanText, /Разом: 1000 ₴/);
    assert.match(newIbanText, /Статус: 🟡 Нове/);
    assert.match(newIbanText, /Очікується оплата на рахунок ФОП \(IBAN\)\./);

    const completedText = formatOrderMessage({
      ...sampleOrderBase,
      status: 'completed',
    });
    assert.match(completedText, /^Замовлення №0001/);
    assert.doesNotMatch(completedText, /Очікується оплата на рахунок ФОП/);
    assert.match(completedText, /Статус: ✅ Виконано/);
    assert.match(completedText, /Клієнт: повідомте ТТН за вказаним телефоном\./);
  });

  it('checks canChangeOrderStatus for private chats and group chats with ORDER_OPERATORS', () => {
    const operators = parseOperatorIds('123456, 789012 ');

    // Приватний чат (!chatId.startsWith('-'))
    assert.equal(canChangeOrderStatus('555000', 555000, operators), true);
    assert.equal(canChangeOrderStatus('555000', 123456, operators), false);

    // Груповий чат (chatId.startsWith('-'))
    assert.equal(canChangeOrderStatus('-100987654321', 123456, operators), true);
    assert.equal(canChangeOrderStatus('-100987654321', 789012, operators), true);
    assert.equal(canChangeOrderStatus('-100987654321', 555000, operators), false);
  });
});
