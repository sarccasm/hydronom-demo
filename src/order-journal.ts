import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ResolvedOrderItem } from './catalog.ts';
import type { DeliveryType, PaymentMethod, ValidatedOrder } from './order.ts';
import {
  buildOrderInlineKeyboard,
  canTransitionOrderStatus,
  formatOrderMessage,
  type InlineButtonSpec,
  type OrderRecordView,
  type OrderStatus,
} from './order-format.ts';

export const RETRY_DELAYS_MINUTES = [15, 30, 60, 120, 240] as const;
export const MAX_DELIVERY_ATTEMPTS = RETRY_DELAYS_MINUTES.length; // 5

export interface OrderRecord extends OrderRecordView {
  requestKey: string | null;
  chatId: string;
  messageId: number | null;
  deliveryAttempts: number;
  nextDeliveryAt: number;
  createdAt: string;
}

export interface TelegramSendApi {
  sendMessage(
    chat_id: string | number,
    text: string,
    other?: {
      reply_markup?: {
        inline_keyboard: InlineButtonSpec[][];
      };
    },
  ): Promise<{ message_id: number }>;
}

export class OrderDeliveryPending extends Error {
  readonly orderId: number;
  readonly totalAmount: number;
  readonly attempt: number;
  readonly nextDeliveryAt: number;

  constructor(params: {
    orderId: number;
    totalAmount: number;
    attempt: number;
    nextDeliveryAt: number;
  }) {
    super(`Order #${params.orderId} saved, Telegram delivery scheduled for retry`);
    this.name = 'OrderDeliveryPending';
    this.orderId = params.orderId;
    this.totalAmount = params.totalAmount;
    this.attempt = params.attempt;
    this.nextDeliveryAt = params.nextDeliveryAt;
  }
}

export type StatusTransitionOutcome =
  | { ok: true; order: OrderRecord; changed: boolean }
  | { ok: false; reason: 'not_found' | 'invalid_transition'; order?: OrderRecord };

export interface OrderJournal {
  submitOrder(order: ValidatedOrder, chatId: string, api?: TelegramSendApi | null): Promise<OrderRecord>;
  deliverOrder(orderId: number, api: TelegramSendApi): Promise<OrderRecord>;
  retryPending(api: TelegramSendApi, chatId: string): Promise<{ delivered: number; failed: number }>;
  getOrderById(id: number): OrderRecord | null;
  transitionStatus(orderId: number, targetStatus: OrderStatus): StatusTransitionOutcome;
  close(): void;
}

interface RawOrderRow {
  id: number;
  request_key: string | null;
  phone: string;
  last_name: string;
  first_name: string;
  delivery_type: string;
  city: string;
  destination: string;
  payment_method: string;
  items_json: string;
  total_amount: number;
  status: string;
  chat_id: string;
  message_id: number | null;
  delivery_attempts: number;
  next_delivery_at: number;
  created_at: string;
}

function mapRowToOrderRecord(row: RawOrderRow): OrderRecord {
  const parsedItems = JSON.parse(row.items_json) as ResolvedOrderItem[];
  return {
    id: Number(row.id),
    requestKey: row.request_key ?? null,
    phone: row.phone,
    lastName: row.last_name,
    firstName: row.first_name,
    deliveryType: row.delivery_type as DeliveryType,
    city: row.city,
    destination: row.destination,
    paymentMethod: row.payment_method as PaymentMethod,
    items: parsedItems,
    totalAmount: Number(row.total_amount),
    status: row.status as OrderStatus,
    chatId: row.chat_id,
    messageId: row.message_id === null || row.message_id === undefined ? null : Number(row.message_id),
    deliveryAttempts: Number(row.delivery_attempts),
    nextDeliveryAt: Number(row.next_delivery_at),
    createdAt: row.created_at,
  };
}

function extractSafeErrorInfo(err: unknown): { errorName: string; errorCode: number | string | null } {
  if (typeof err === 'object' && err !== null) {
    const obj = err as Record<string, unknown>;
    const errorName = typeof obj.name === 'string' && obj.name ? obj.name : 'Error';
    const rawCode = obj.error_code ?? obj.code ?? obj.status ?? null;
    const errorCode =
      typeof rawCode === 'number' || typeof rawCode === 'string' ? rawCode : null;
    return { errorName, errorCode };
  }
  return { errorName: 'UnknownError', errorCode: null };
}

function logSafeDeliveryFailure(params: {
  orderId: number;
  attempt: number;
  method: string;
  err: unknown;
}): void {
  const { errorName, errorCode } = extractSafeErrorInfo(params.err);
  // Логуємо виключно безпечні структуровані поля без message/stack/URL, щоб ніколи не витік токен чи ПД клієнта
  console.error(
    JSON.stringify({
      level: 'error',
      event: 'telegram_delivery_failed',
      orderId: params.orderId,
      attempt: params.attempt,
      method: params.method,
      errorName,
      errorCode,
    }),
  );
}

export function openOrderJournal(dbPath: string): OrderJournal {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA busy_timeout = 5000;');
  db.exec('PRAGMA journal_mode = WAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_key TEXT UNIQUE,
      phone TEXT NOT NULL,
      last_name TEXT NOT NULL,
      first_name TEXT NOT NULL,
      delivery_type TEXT NOT NULL,
      city TEXT NOT NULL,
      destination TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      items_json TEXT NOT NULL,
      total_amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      chat_id TEXT NOT NULL,
      message_id INTEGER,
      delivery_attempts INTEGER NOT NULL DEFAULT 0,
      next_delivery_at INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_orders_retry
      ON orders (chat_id, next_delivery_at, id)
      WHERE message_id IS NULL;
  `);

  const stmtSelectById = db.prepare('SELECT * FROM orders WHERE id = ?');
  const stmtSelectByRequestKey = db.prepare('SELECT * FROM orders WHERE request_key = ?');
  const stmtInsertOrder = db.prepare(`
    INSERT INTO orders (
      request_key,
      phone,
      last_name,
      first_name,
      delivery_type,
      city,
      destination,
      payment_method,
      items_json,
      total_amount,
      status,
      chat_id,
      message_id,
      delivery_attempts,
      next_delivery_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, NULL, 0, 0)
  `);
  const stmtMarkDelivered = db.prepare(`
    UPDATE orders
       SET message_id = ?,
           next_delivery_at = 0
     WHERE id = ? AND message_id IS NULL
  `);
  const stmtMarkDeliveryFailed = db.prepare(`
    UPDATE orders
       SET delivery_attempts = ?,
           next_delivery_at = ?
     WHERE id = ? AND message_id IS NULL
  `);
  const stmtSelectPendingRetries = db.prepare(`
    SELECT *
      FROM orders
     WHERE chat_id = ?
       AND message_id IS NULL
       AND delivery_attempts < ?
       AND next_delivery_at <= ?
     ORDER BY next_delivery_at ASC, id ASC
     LIMIT 10
  `);
  const stmtUpdateStatus = db.prepare(`
    UPDATE orders
       SET status = ?
     WHERE id = ? AND status = ?
  `);

  // In-flight мапи в пам'яті для захисту від одночасних конкурентних викликів
  const inFlightByRequestKey = new Map<string, Promise<OrderRecord>>();
  const inFlightDeliveryByOrderId = new Map<number, Promise<OrderRecord>>();

  const getOrderByIdInternal = (id: number): OrderRecord | null => {
    const row = stmtSelectById.get(id) as RawOrderRow | undefined;
    return row ? mapRowToOrderRecord(row) : null;
  };

  const getOrderByRequestKeyInternal = (requestKey: string): OrderRecord | null => {
    const row = stmtSelectByRequestKey.get(requestKey) as RawOrderRow | undefined;
    return row ? mapRowToOrderRecord(row) : null;
  };

  const insertOrFindOrder = (order: ValidatedOrder, chatId: string): OrderRecord => {
    if (order.requestKey) {
      const existing = getOrderByRequestKeyInternal(order.requestKey);
      if (existing) {
        return existing;
      }
    }

    try {
      const result = stmtInsertOrder.run(
        order.requestKey,
        order.customer.phone,
        order.customer.lastName,
        order.customer.firstName,
        order.delivery.type,
        order.delivery.city,
        order.delivery.destination,
        order.payment.method,
        JSON.stringify(order.items),
        order.totalAmount,
        chatId,
      );
      const insertedId = Number(result.lastInsertRowid);
      const created = getOrderByIdInternal(insertedId);
      if (!created) {
        throw new Error(`Failed to load newly inserted order #${insertedId}`);
      }
      return created;
    } catch (err) {
      // Якщо паралельний запит із тим самим request_key встиг вставити запис на рівні UNIQUE
      if (order.requestKey) {
        const existing = getOrderByRequestKeyInternal(order.requestKey);
        if (existing) {
          return existing;
        }
      }
      throw err;
    }
  };

  const deliverOrderInternal = (orderId: number, api: TelegramSendApi): Promise<OrderRecord> => {
    const active = inFlightDeliveryByOrderId.get(orderId);
    if (active) {
      return active;
    }

    const task = (async (): Promise<OrderRecord> => {
      const current = getOrderByIdInternal(orderId);
      if (!current) {
        throw new Error(`Order #${orderId} not found`);
      }

      if (current.messageId !== null) {
        return current;
      }

      if (!current.chatId.trim()) {
        const nextAttempt = current.deliveryAttempts + 1;
        const delayMinutes =
          RETRY_DELAYS_MINUTES[Math.min(nextAttempt - 1, RETRY_DELAYS_MINUTES.length - 1)];
        const nextAt = Date.now() + delayMinutes * 60_000;
        stmtMarkDeliveryFailed.run(nextAttempt, nextAt, current.id);
        throw new OrderDeliveryPending({
          orderId: current.id,
          totalAmount: current.totalAmount,
          attempt: nextAttempt,
          nextDeliveryAt: nextAt,
        });
      }

      if (current.deliveryAttempts >= MAX_DELIVERY_ATTEMPTS) {
        throw new OrderDeliveryPending({
          orderId: current.id,
          totalAmount: current.totalAmount,
          attempt: current.deliveryAttempts,
          nextDeliveryAt: current.nextDeliveryAt,
        });
      }

      const text = formatOrderMessage(current);
      const keyboard = buildOrderInlineKeyboard(
        current.id,
        current.status,
        current.paymentMethod,
      );

      try {
        const sent = await api.sendMessage(current.chatId, text, {
          reply_markup: { inline_keyboard: keyboard },
        });
        stmtMarkDelivered.run(sent.message_id, current.id);
        return getOrderByIdInternal(current.id)!;
      } catch (err) {
        const latest = getOrderByIdInternal(current.id) ?? current;
        if (latest.messageId !== null) {
          return latest;
        }

        const nextAttempt = latest.deliveryAttempts + 1;
        const delayIdx = Math.min(nextAttempt - 1, RETRY_DELAYS_MINUTES.length - 1);
        const delayMs = RETRY_DELAYS_MINUTES[delayIdx] * 60_000;
        const nextDeliveryAt = Date.now() + delayMs;

        stmtMarkDeliveryFailed.run(nextAttempt, nextDeliveryAt, latest.id);
        logSafeDeliveryFailure({
          orderId: latest.id,
          attempt: nextAttempt,
          method: 'sendMessage',
          err,
        });

        throw new OrderDeliveryPending({
          orderId: latest.id,
          totalAmount: latest.totalAmount,
          attempt: nextAttempt,
          nextDeliveryAt,
        });
      }
    })();

    inFlightDeliveryByOrderId.set(orderId, task);
    const cleanupDelivery = (): void => {
      if (inFlightDeliveryByOrderId.get(orderId) === task) {
        inFlightDeliveryByOrderId.delete(orderId);
      }
    };
    task.then(cleanupDelivery, cleanupDelivery);

    return task;
  };

  return {
    async submitOrder(
      order: ValidatedOrder,
      chatId: string,
      api?: TelegramSendApi | null,
    ): Promise<OrderRecord> {
      const key = order.requestKey;
      if (key) {
        const pendingSameKey = inFlightByRequestKey.get(key);
        if (pendingSameKey) {
          return pendingSameKey;
        }
      }

      const workflow = (async (): Promise<OrderRecord> => {
        const record = insertOrFindOrder(order, chatId);
        if (record.messageId !== null) {
          return record;
        }
        if (!api) {
          return record;
        }
        const now = Date.now();
        if (
          record.deliveryAttempts > 0 &&
          (record.deliveryAttempts >= MAX_DELIVERY_ATTEMPTS || record.nextDeliveryAt > now)
        ) {
          throw new OrderDeliveryPending({
            orderId: record.id,
            totalAmount: record.totalAmount,
            attempt: record.deliveryAttempts,
            nextDeliveryAt: record.nextDeliveryAt,
          });
        }
        return deliverOrderInternal(record.id, api);
      })();

      if (key) {
        inFlightByRequestKey.set(key, workflow);
        const cleanupKey = (): void => {
          if (inFlightByRequestKey.get(key) === workflow) {
            inFlightByRequestKey.delete(key);
          }
        };
        workflow.then(cleanupKey, cleanupKey);
      }

      return workflow;
    },

    deliverOrder(orderId: number, api: TelegramSendApi): Promise<OrderRecord> {
      return deliverOrderInternal(orderId, api);
    },

    async retryPending(
      api: TelegramSendApi,
      chatId: string,
    ): Promise<{ delivered: number; failed: number }> {
      if (!chatId.trim()) {
        return { delivered: 0, failed: 0 };
      }

      const now = Date.now();
      const rows = stmtSelectPendingRetries.all(
        chatId,
        MAX_DELIVERY_ATTEMPTS,
        now,
      ) as unknown as RawOrderRow[];

      let delivered = 0;
      let failed = 0;

      for (const row of rows) {
        const orderId = Number(row.id);
        try {
          await deliverOrderInternal(orderId, api);
          delivered++;
        } catch (err) {
          if (err instanceof OrderDeliveryPending) {
            failed++;
          } else {
            failed++;
            logSafeDeliveryFailure({
              orderId,
              attempt: Number(row.delivery_attempts) + 1,
              method: 'retryPending',
              err,
            });
          }
        }
      }

      return { delivered, failed };
    },

    getOrderById(id: number): OrderRecord | null {
      return getOrderByIdInternal(id);
    },

    transitionStatus(orderId: number, targetStatus: OrderStatus): StatusTransitionOutcome {
      const existing = getOrderByIdInternal(orderId);
      if (!existing) {
        return { ok: false, reason: 'not_found' };
      }

      if (existing.status === targetStatus) {
        return { ok: true, order: existing, changed: false };
      }

      if (!canTransitionOrderStatus(existing.status, targetStatus, existing.paymentMethod)) {
        return { ok: false, reason: 'invalid_transition', order: existing };
      }

      const result = stmtUpdateStatus.run(targetStatus, orderId, existing.status);
      const reloaded = getOrderByIdInternal(orderId)!;

      if (Number(result.changes) === 0) {
        if (reloaded.status === targetStatus) {
          return { ok: true, order: reloaded, changed: false };
        }
        return { ok: false, reason: 'invalid_transition', order: reloaded };
      }

      return { ok: true, order: reloaded, changed: true };
    },

    close(): void {
      db.close();
    },
  };
}
