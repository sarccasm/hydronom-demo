import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { createProductCatalog } from '../src/catalog.ts';
import {
  normalizeUkrainianPhone,
  OrderValidationError,
  validateOrderPayload,
} from '../src/order.ts';

function makeFixtureCatalog() {
  const dir = mkdtempSync(join(tmpdir(), 'hydronom-order-val-'));
  const file = join(dir, 'products.csv');
  writeFileSync(
    file,
    'id,title,price,in_stock\nHD-1042,Змішувач Nord,4650,true\nHD-3012,Душова система Skagen,12400,так\n',
    'utf8',
  );
  return {
    catalog: createProductCatalog(file),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

describe('Order Validation (src/order.ts)', () => {
  it('normalizes formatted Ukrainian phone numbers and rejects invalid ones', () => {
    assert.equal(normalizeUkrainianPhone('+38 (066) 505-59-56'), '+380665055956');
    assert.equal(normalizeUkrainianPhone('+380 67 123 45 67'), '+380671234567');

    for (const badPhone of ['0665055956', '380665055956', '+48123456789', '+38066505595', '+3806650559567']) {
      assert.throws(() => normalizeUkrainianPhone(badPhone), OrderValidationError);
    }
  });

  it('accepts Cyrillic names (including apostrophe and hyphen) and rejects Latin/empty names', (t) => {
    const { catalog, cleanup } = makeFixtureCatalog();
    t.after(cleanup);

    const valid = validateOrderPayload(
      {
        requestKey: 'req-001',
        customer: {
          phone: '+38 (066) 505-59-56',
          lastName: "Дем'яненко-Коваль",
          firstName: 'Марія',
        },
        delivery: {
          type: 'courier',
          city: 'м. Чернівці',
          destination: 'вул. Головна, 120, кв. 15',
        },
        payment: { method: 'cod' },
        items: [{ productId: 'HD-1042', quantity: 1 }],
      },
      catalog,
    );

    assert.equal(valid.customer.phone, '+380665055956');
    assert.equal(valid.customer.lastName, "Дем'яненко-Коваль");
    assert.equal(valid.requestKey, 'req-001');

    assert.throws(
      () =>
        validateOrderPayload(
          {
            customer: { phone: '+380665055956', lastName: 'Shevchenko', firstName: 'Marina' },
            delivery: { type: 'branch', city: 'Чернівці', destination: 'Відділення №1' },
            payment: { method: 'iban' },
            items: [{ productId: 'HD-1042', quantity: 1 }],
          },
          catalog,
        ),
      OrderValidationError,
    );
  });

  it('validates delivery types, payment methods, and integer item quantities >= 1', (t) => {
    const { catalog, cleanup } = makeFixtureCatalog();
    t.after(cleanup);

    const base = {
      customer: { phone: '+380665055956', lastName: 'Шевченко', firstName: 'Тарас' },
      delivery: { type: 'branch', city: 'Чернівці', destination: 'Відділення №5' },
      payment: { method: 'iban' },
      items: [{ productId: 'HD-1042', quantity: 1 }],
    };

    assert.throws(
      () =>
        validateOrderPayload(
          { ...base, delivery: { ...base.delivery, type: 'drone' } },
          catalog,
        ),
      OrderValidationError,
    );

    assert.throws(
      () =>
        validateOrderPayload(
          { ...base, payment: { method: 'crypto' } },
          catalog,
        ),
      OrderValidationError,
    );

    assert.throws(
      () =>
        validateOrderPayload(
          { ...base, items: [{ productId: 'HD-1042', quantity: 0 }] },
          catalog,
        ),
      OrderValidationError,
    );

    assert.throws(
      () =>
        validateOrderPayload(
          { ...base, items: [{ productId: 'HD-1042', quantity: 1.5 }] },
          catalog,
        ),
      OrderValidationError,
    );
  });
});
