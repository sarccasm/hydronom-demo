import { Bot, GrammyError } from 'grammy'
import type { Payload } from 'payload'
import { importProductsFromCsvText } from './csv-importer'
import {
  buildOrderInlineKeyboard,
  canChangeOrderStatus,
  canTransitionOrderStatus,
  formatTelegramOrderMessage,
  parseOperatorIds,
  parseOrderCallbackData,
  type DeliveryType,
  type OrderMessageView,
  type OrderStatus,
  type PaymentMethod,
} from './order-format'

const RETRY_DELAYS_MINUTES = [15, 30, 60, 120, 240] as const
const MAX_CSV_IMPORT_BYTES = 5 * 1024 * 1024

interface GlobalBotSingleton {
  __hydronomBot?: Bot
  __hydronomBotStarted?: boolean
  __hydronomPayload?: Payload
  __hydronomRetryTimer?: ReturnType<typeof setInterval>
}

const g = globalThis as unknown as GlobalBotSingleton

function mapDocToOrderView(doc: Record<string, unknown>): OrderMessageView {
  const rawItems = Array.isArray(doc.items) ? doc.items : []
  return {
    id: doc.id as number | string,
    orderNumber: String(doc.orderNumber ?? `№${String(doc.id).padStart(4, '0')}`),
    customerLastName: String(doc.customerLastName ?? ''),
    customerFirstName: String(doc.customerFirstName ?? ''),
    customerPhone: String(doc.customerPhone ?? ''),
    deliveryType: (doc.deliveryType as DeliveryType) ?? 'branch',
    city: String(doc.city ?? ''),
    destination: String(doc.destination ?? ''),
    paymentMethod: (doc.paymentMethod as PaymentMethod) ?? 'iban',
    items: rawItems.map((it: Record<string, unknown>) => ({
      productSku: String(it.productSku ?? ''),
      title: String(it.title ?? ''),
      color: it.color ? String(it.color) : null,
      quantity: Number(it.quantity ?? 1),
      unitPrice: Number(it.unitPrice ?? 0),
    })),
    totalAmount: Number(doc.totalAmount ?? 0),
    status: (doc.status as OrderStatus) ?? 'new',
    ttn: doc.ttn ? String(doc.ttn) : null,
    comment: doc.comment ? String(doc.comment) : null,
  }
}

export async function syncOrderWithTelegram(orderId: number | string): Promise<void> {
  const payload = g.__hydronomPayload
  const bot = g.__hydronomBot
  const targetChatId = (process.env.TELEGRAM_CHAT_ID ?? '').trim()

  if (!payload || !bot || !targetChatId) return

  const doc = (await payload.findByID({
    collection: 'orders',
    id: orderId,
    overrideAccess: true,
  })) as unknown as Record<string, unknown>

  if (!doc) return

  const view = mapDocToOrderView(doc)
  const text = formatTelegramOrderMessage(view)
  const keyboard = buildOrderInlineKeyboard(view.id, view.status, view.paymentMethod)
  const existingMessageId = doc.telegramMessageId ? Number(doc.telegramMessageId) : null
  const chatId = doc.telegramChatId ? String(doc.telegramChatId) : targetChatId

  if (existingMessageId) {
    try {
      await bot.api.editMessageText(chatId, existingMessageId, text, {
        reply_markup: { inline_keyboard: keyboard },
      })
    } catch (err) {
      if (!(err instanceof GrammyError && err.description.includes('message is not modified'))) {
        console.error(
          JSON.stringify({
            level: 'error',
            event: 'telegram_edit_failed',
            orderId: view.id,
            errorName: err instanceof Error ? err.name : 'UnknownError',
          }),
        )
      }
    }
    return
  }

  try {
    const sent = await bot.api.sendMessage(chatId, text, {
      reply_markup: { inline_keyboard: keyboard },
    })

    await payload.update({
      collection: 'orders',
      id: orderId,
      overrideAccess: true,
      context: { skipTelegramSync: true },
      data: {
        telegramChatId: chatId,
        telegramMessageId: sent.message_id,
        nextDeliveryAt: 0,
      },
    })
  } catch (err) {
    const attempts = Number(doc.deliveryAttempts ?? 0) + 1
    const delayMin =
      RETRY_DELAYS_MINUTES[Math.min(attempts - 1, RETRY_DELAYS_MINUTES.length - 1)]
    const nextAt = Date.now() + delayMin * 60_000

    await payload.update({
      collection: 'orders',
      id: orderId,
      overrideAccess: true,
      context: { skipTelegramSync: true },
      data: {
        telegramChatId: chatId,
        deliveryAttempts: attempts,
        nextDeliveryAt: nextAt,
      },
    })

    console.error(
      JSON.stringify({
        level: 'error',
        event: 'telegram_send_failed_scheduled_retry',
        orderId: view.id,
        attempt: attempts,
        errorName: err instanceof Error ? err.name : 'UnknownError',
      }),
    )
  }
}

async function sweepPendingOrders(): Promise<void> {
  const payload = g.__hydronomPayload
  if (!payload || !g.__hydronomBot || !(process.env.TELEGRAM_CHAT_ID ?? '').trim()) return

  const pending = await payload.find({
    collection: 'orders',
    overrideAccess: true,
    limit: 10,
    where: {
      and: [
        { telegramMessageId: { exists: false } },
        { deliveryAttempts: { less_than: 5 } },
        { nextDeliveryAt: { less_than_equal: Date.now() } },
      ],
    },
  })

  for (const doc of pending.docs) {
    await syncOrderWithTelegram(doc.id)
  }
}

export async function initTelegramOrderBot(payload: Payload): Promise<void> {
  g.__hydronomPayload = payload

  const token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim()
  if (!token || g.__hydronomBotStarted) return

  const targetChatId = (process.env.TELEGRAM_CHAT_ID ?? '').trim()
  const operators = parseOperatorIds(process.env.ORDER_OPERATORS)

  const bot = new Bot(token)
  g.__hydronomBot = bot
  g.__hydronomBotStarted = true

  bot.command('start', async (ctx) => {
    await ctx.reply(
      [
        '👋 Бот CRM та прийому замовлень Hydronom (Payload CMS 3.0) активний.',
        `TELEGRAM_CHAT_ID=${ctx.chat.id}`,
        ctx.from ? `Ваш user_id: ${ctx.from.id}` : '',
        '',
        '💡 Оператори магазину можуть надіслати в робочий чат оновлений прайс (.csv), і каталог оновиться в базі даних.',
      ]
        .filter(Boolean)
        .join('\n'),
    )
  })

  bot.command('chatid', async (ctx) => {
    await ctx.reply(
      [
        `TELEGRAM_CHAT_ID=${ctx.chat.id}`,
        ctx.from ? `Ваш user_id (для ORDER_OPERATORS): ${ctx.from.id}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    )
  })

  // Масовий імпорт прайсу просто перетягуванням CSV-файлу в чат Telegram-бота!
  bot.on('message:document', async (ctx) => {
    const chatId = String(ctx.chat.id)
    const userId = ctx.from.id
    if (!canChangeOrderStatus(chatId, userId, operators, targetChatId)) {
      console.warn(
        JSON.stringify({ level: 'warn', event: 'telegram_csv_import_denied', chatId, userId }),
      )
      return
    }

    const doc = ctx.message.document
    if (!doc.file_name?.toLowerCase().endsWith('.csv')) {
      return
    }
    if (typeof doc.file_size === 'number' && doc.file_size > MAX_CSV_IMPORT_BYTES) {
      await ctx.reply('❌ Файл прайсу завеликий (максимум 5 МБ).')
      return
    }

    try {
      const file = await ctx.getFile()
      if (!file.file_path) return
      const fileUrl = `https://api.telegram.org/file/bot${token}/${file.file_path}`
      const res = await fetch(fileUrl)
      if (!res.ok) throw new Error('Не вдалося завантажити файл із Telegram.')
      const buffer = await res.arrayBuffer()
      if (buffer.byteLength > MAX_CSV_IMPORT_BYTES) {
        await ctx.reply('❌ Файл прайсу завеликий (максимум 5 МБ).')
        return
      }

      let csvText = ''
      try {
        csvText = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
      } catch {
        csvText = new TextDecoder('windows-1251').decode(buffer)
      }

      const report = await importProductsFromCsvText(payload, csvText)
      await ctx.reply(
        [
          '✅ Імпорт CSV-каталогу в базу Payload CMS успішний:',
          `• Оброблено рядків: ${report.totalRows}`,
          `• Додано нових товарів: ${report.created}`,
          `• Оновлено існуючих: ${report.updated}`,
          `• Позначено "Немає в наявності": ${report.outOfStockCount}`,
        ].join('\n'),
      )
    } catch (err) {
      await ctx.reply(
        `❌ Помилка імпорту CSV: ${err instanceof Error ? err.message : 'Невідомий формат'}`,
      )
    }
  })

  // Кнопки зміни статусу замовлення прямо в Telegram -> оновлюють запис у Payload Admin /admin
  bot.on('callback_query:data', async (ctx) => {
    const parsed = parseOrderCallbackData(ctx.callbackQuery.data)
    if (!parsed) {
      await ctx.answerCallbackQuery()
      return
    }

    const chatId = ctx.chat ? String(ctx.chat.id) : ''
    if (!canChangeOrderStatus(chatId, ctx.from.id, operators, targetChatId)) {
      await ctx.answerCallbackQuery({
        text: 'У вас немає прав оператора для зміни статусу замовлення.',
        show_alert: true,
      })
      return
    }

    try {
      const idVal = /^\d+$/.test(parsed.orderId) ? Number(parsed.orderId) : parsed.orderId
      const existing = (await payload.findByID({
        collection: 'orders',
        id: idVal,
        overrideAccess: true,
      })) as unknown as Record<string, unknown>

      if (!existing) {
        await ctx.answerCallbackQuery({ text: 'Замовлення не знайдено', show_alert: true })
        return
      }

      const currentStatus = (existing.status as OrderStatus) ?? 'new'
      const payMethod = (existing.paymentMethod as PaymentMethod) ?? 'iban'

      if (!canTransitionOrderStatus(currentStatus, parsed.nextStatus, payMethod)) {
        await ctx.answerCallbackQuery({ text: 'Статус уже оновлено раніше' })
        return
      }

      const updated = (await payload.update({
        collection: 'orders',
        id: idVal,
        overrideAccess: true,
        context: { skipTelegramSync: true },
        data: { status: parsed.nextStatus },
      })) as unknown as Record<string, unknown>

      const view = mapDocToOrderView(updated)
      await ctx.editMessageText(formatTelegramOrderMessage(view), {
        reply_markup: {
          inline_keyboard: buildOrderInlineKeyboard(view.id, view.status, view.paymentMethod),
        },
      })
      await ctx.answerCallbackQuery({ text: 'Статус синхронізовано з CRM' })
    } catch {
      await ctx.answerCallbackQuery({ text: 'Помилка оновлення статусу', show_alert: true })
    }
  })

  bot.catch((err) => {
    if (err.error instanceof GrammyError && err.error.error_code === 409) {
      console.warn(
        'Telegram Bot 409 Conflict: інший процес уже слухає getUpdates для цього токена (відправки замовлень працюватимуть у штатному режимі).',
      )
      return
    }
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'telegram_bot_error',
        errorName: err.error instanceof Error ? err.error.name : 'BotError',
      }),
    )
  })

  g.__hydronomRetryTimer = setInterval(() => {
    void sweepPendingOrders()
  }, 60_000)
  g.__hydronomRetryTimer.unref?.()

  if (process.env.NEXT_PHASE !== 'phase-production-build' && process.env.DISABLE_TELEGRAM_POLLING !== 'true') {
    void bot
      .start({
        onStart: (info) => {
          console.log(
            JSON.stringify({
              level: 'info',
              event: 'payload_telegram_bot_started',
              username: info.username,
            }),
          )
        },
      })
      .catch(() => {})
  }
}
