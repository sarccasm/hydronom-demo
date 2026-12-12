import type { Payload } from 'payload'

const SWEEP_INTERVAL_MS = 10 * 60_000

const g = globalThis as unknown as { __hydronomOrderMaintenanceTimer?: ReturnType<typeof setInterval> }

/** Межа часу створення: старші за неї неоплачені IBAN-замовлення скасовуються. null — функцію вимкнено. */
export function unpaidOrderCutoff(
  now: number,
  env: Record<string, string | undefined> = process.env,
): Date | null {
  const raw = env.UNPAID_IBAN_ORDER_TTL_HOURS
  const hours = raw === undefined || raw.trim() === '' ? 48 : Number(raw)
  if (!Number.isFinite(hours) || hours <= 0) return null
  return new Date(now - hours * 3_600_000)
}

/**
 * Скасовує IBAN-замовлення, які так і лишились у статусі «Нове» (оплату не отримано) довше
 * за UNPAID_IBAN_ORDER_TTL_HOURS. Скасування повертає товар на склад і оновлює повідомлення в Telegram.
 * Замовлення з післяплатою не чіпаємо: їх підтверджує менеджер.
 */
export async function cancelExpiredUnpaidOrders(payload: Payload, now = Date.now()): Promise<number> {
  const cutoff = unpaidOrderCutoff(now)
  if (!cutoff) return 0

  const expired = await payload.find({
    collection: 'orders',
    where: {
      and: [
        { status: { equals: 'new' } },
        { paymentMethod: { equals: 'iban' } },
        { createdAt: { less_than: cutoff.toISOString() } },
      ],
    },
    limit: 50,
    depth: 0,
    overrideAccess: true,
  })

  let cancelled = 0
  for (const order of expired.docs) {
    try {
      await payload.update({
        collection: 'orders',
        id: order.id,
        overrideAccess: true,
        data: { status: 'cancelled' },
      })
      cancelled += 1
    } catch (err) {
      console.error(
        JSON.stringify({
          level: 'error',
          event: 'unpaid_order_cancel_failed',
          orderId: order.id,
          errorName: err instanceof Error ? err.name : 'UnknownError',
        }),
      )
    }
  }
  if (cancelled > 0) {
    console.log(JSON.stringify({ level: 'info', event: 'unpaid_orders_cancelled', count: cancelled }))
  }
  return cancelled
}

export function startOrderMaintenance(payload: Payload): void {
  if (g.__hydronomOrderMaintenanceTimer || process.env.NEXT_PHASE === 'phase-production-build') return
  const run = () => {
    void cancelExpiredUnpaidOrders(payload).catch(() => {})
  }
  run()
  g.__hydronomOrderMaintenanceTimer = setInterval(run, SWEEP_INTERVAL_MS)
  g.__hydronomOrderMaintenanceTimer.unref?.()
}
