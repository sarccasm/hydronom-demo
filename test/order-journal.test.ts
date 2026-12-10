import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { createProductCatalog } from '../src/catalog.ts';
import { createApiHttpServer } from '../src/index.ts';
import {
  OrderDeliveryPending,
  openOrderJournal,
  RETRY_DELAYS_MINUTES,
  type TelegramSendApi,
} from '../src/order-journal.ts';
import type { ValidatedOrder } from '../src/order.ts';

function createSampleOrder(requestKey: string | null = 'idem-key-1'): ValidatedOrder {
  return {
    requestKey,
    customer: {
      phone: '+380665055956',
      lastName: 'Шевченко',
      firstName: 'Маріна',
    },
    delivery: {
      type: 'branch',
      city: 'Чернівці',
      destination: 'Відділення №7',
    },
    payment: {
      method: 'iban',
    },
    items: [
      {
        productId: 'HD-1042',
        title: 'Змішувач для умивальника Nord',
        quantity: 2,
        price: 4650,
      },
    ],
    totalAmount: 9300,
  };
}

describe('SQLite Order Journal & Retry Delivery (src/order-journal.ts)', () => {
  it('guarantees idempotency by requestKey across sequential and concurrent calls', async () => {
    const journal = openOrderJournal(':memory:');
    let sendCalls = 0;

    const fakeApi: TelegramSendApi = {
      async sendMessage() {
        sendCalls++;
        await new Promise((r) => setTimeout(r, 15));
        return { message_id: 101 };
      },
    };

    const payload = createSampleOrder('dup-click-key');
    const [first, second] = await Promise.all([
      journal.submitOrder(payload, '-100111222', fakeApi),
      journal.submitOrder(payload, '-100111222', fakeApi),
    ]);

    assert.equal(first.id, second.id);
    assert.equal(first.messageId, 101);
    assert.equal(sendCalls, 1);

    const third = await journal.submitOrder(payload, '-100111222', fakeApi);
    assert.equal(third.id, first.id);
    assert.equal(sendCalls, 1);

    journal.close();
  });

  it('schedules retries at [15, 30, 60, 120, 240] min, stops after 5 attempts, and never leaks tokens/PII in logs', async (t) => {
    let fakeNow = 1_700_000_000_000;
    t.mock.method(Date, 'now', () => fakeNow);

    const loggedErrors: string[] = [];
    t.mock.method(console, 'error', (...args: unknown[]) => {
      loggedErrors.push(args.map(String).join(' '));
    });

    const SECRET_TOKEN = '999888777:AAH_SUPER_SECRET_BOT_TOKEN_DO_NOT_LEAK';
    const journal = openOrderJournal(':memory:');
    const chatId = '-100555777';

    let apiCallCount = 0;
    const failingApi: TelegramSendApi = {
      async sendMessage() {
        apiCallCount++;
        const err = new Error(
          `Request to https://api.telegram.org/bot${SECRET_TOKEN}/sendMessage failed for +380665055956 Шевченко`,
        ) as Error & { error_code?: number };
        err.name = 'GrammyError';
        err.error_code = 502;
        throw err;
      },
    };

    // Спроба №1 під час первинного submitOrder -> помилка -> затримка 15 хв
    await assert.rejects(
      () => journal.submitOrder(createSampleOrder('retry-test-1'), chatId, failingApi),
      OrderDeliveryPending,
    );

    let record = journal.getOrderById(1)!;
    assert.equal(record.deliveryAttempts, 1);
    assert.equal(record.messageId, null);
    assert.equal(record.nextDeliveryAt, fakeNow + RETRY_DELAYS_MINUTES[0] * 60_000);

    // Якщо час ще не настав — retryPending нічого не відправляє
    fakeNow += 14 * 60_000;
    const earlySweep = await journal.retryPending(failingApi, chatId);
    assert.deepEqual(earlySweep, { delivered: 0, failed: 0 });
    assert.equal(apiCallCount, 1);

    // Проходимо спроби 2..5 за графіком [15, 30, 60, 120, 240] хв
    for (let attempt = 2; attempt <= 5; attempt++) {
      const prevDelayMin = RETRY_DELAYS_MINUTES[attempt - 2];
      fakeNow = record.nextDeliveryAt; // рівно момент наступного ретраю
      assert.ok(prevDelayMin > 0);

      const sweep = await journal.retryPending(failingApi, chatId);
      assert.deepEqual(sweep, { delivered: 0, failed: 1 });

      record = journal.getOrderById(1)!;
      assert.equal(record.deliveryAttempts, attempt);
      const expectedNextDelay = RETRY_DELAYS_MINUTES[attempt - 1] * 60_000;
      assert.equal(record.nextDeliveryAt, fakeNow + expectedNextDelay);
    }

    assert.equal(apiCallCount, 5);

    // Після 5 невдалих спроб замовлення більше не вибирається воркером
    fakeNow += 1000 * 60_000;
    const exhaustedSweep = await journal.retryPending(failingApi, chatId);
    assert.deepEqual(exhaustedSweep, { delivered: 0, failed: 0 });
    assert.equal(apiCallCount, 5);

    // Перевіряємо, що в жодному рядку console.error немає ні токена, ні телефону/прізвища клієнта
    assert.equal(loggedErrors.length, 5);
    for (const line of loggedErrors) {
      assert.equal(line.includes(SECRET_TOKEN), false, 'Bot token leaked into error logs!');
      assert.equal(line.includes('+380665055956'), false, 'Customer phone leaked into error logs!');
      assert.equal(line.includes('Шевченко'), false, 'Customer surname leaked into error logs!');
      const parsed = JSON.parse(line) as Record<string, unknown>;
      assert.equal(parsed.orderId, 1);
      assert.equal(parsed.errorName, 'GrammyError');
      assert.equal(parsed.errorCode, 502);
    }

    journal.close();
  });

  it('delivers pending order once Telegram recovers and returns 200 OK from HTTP server even when Telegram fails', async (t) => {
    let fakeNow = 1_700_000_000_000;
    t.mock.method(Date, 'now', () => fakeNow);
    t.mock.method(console, 'error', () => {});

    const tempDir = mkdtempSync(join(tmpdir(), 'hydronom-http-test-'));
    t.after(() => rmSync(tempDir, { recursive: true, force: true }));

    const csvFile = join(tempDir, 'products.csv');
    writeFileSync(csvFile, 'id,title,price,in_stock\nHD-1042,Змішувач Nord,4650,true\n', 'utf8');

    const catalog = createProductCatalog(csvFile);
    const journal = openOrderJournal(':memory:');
    const chatId = '-100999000';

    let telegramOnline = false;
    const flakyApi: TelegramSendApi = {
      async sendMessage() {
        if (!telegramOnline) {
          throw new Error('Telegram temporary outage');
        }
        return { message_id: 777 };
      },
    };

    const server = createApiHttpServer({
      catalog,
      journal,
      chatId,
      telegramApi: flakyApi,
      corsOrigin: '*',
    });

    await new Promise<void>((resolve) => server.listen(0, resolve));
    t.after(() => {
      server.close();
      journal.close();
    });

    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    // 1. GET /api/products
    const prodRes = await fetch(`${baseUrl}/api/products`);
    assert.equal(prodRes.status, 200);
    const prodBody = (await prodRes.json()) as { ok: boolean; products: Array<{ id: string }> };
    assert.equal(prodBody.ok, true);
    assert.equal(prodBody.products[0].id, 'HD-1042');

    // 2. POST /api/orders коли Telegram лежить -> сервер все одно повертає 200 OK зі збереженим orderId
    const orderRes = await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requestKey: 'http-order-1',
        customer: { phone: '+380665055956', lastName: 'Шевченко', firstName: 'Маріна' },
        delivery: { type: 'branch', city: 'Чернівці', destination: 'Відділення №7' },
        payment: { method: 'iban' },
        items: [{ productId: 'HD-1042', quantity: 2 }],
      }),
    });

    assert.equal(orderRes.status, 200);
    const orderBody = (await orderRes.json()) as {
      ok: boolean;
      orderId: number;
      totalAmount: number;
    };
    assert.equal(orderBody.ok, true);
    assert.equal(orderBody.orderId, 1);
    assert.equal(orderBody.totalAmount, 9300);
    assert.equal(journal.getOrderById(1)?.messageId, null);

    // 3. Telegram відновлюється через 15 хвилин -> retryPending доставляє повідомлення
    telegramOnline = true;
    fakeNow += 15 * 60_000;
    const retryResult = await journal.retryPending(flakyApi, chatId);
    assert.deepEqual(retryResult, { delivered: 1, failed: 0 });
    assert.equal(journal.getOrderById(1)?.messageId, 777);
  });
});
