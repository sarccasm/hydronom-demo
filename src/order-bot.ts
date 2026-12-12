import { Bot, GrammyError, HttpError } from 'grammy';
import {
  buildOrderInlineKeyboard,
  canChangeOrderStatus,
  formatOrderMessage,
  parseOrderCallbackData,
} from './order-format.ts';
import type { OrderJournal } from './order-journal.ts';

export interface OrderBotOptions {
  token: string;
  targetChatId: string;
  operators: ReadonlySet<string>;
  journal: OrderJournal;
  retryIntervalMs?: number;
}

export interface OrderBotService {
  readonly bot: Bot;
  start(): Promise<void>;
  stop(): Promise<void>;
}

function logSafeBotError(scope: string, err: unknown): void {
  if (err instanceof GrammyError) {
    if (err.error_code === 409) {
      console.error(
        JSON.stringify({
          level: 'warn',
          scope,
          errorName: 'GrammyError',
          errorCode: 409,
          hint: 'Conflict (409): another bot instance is already running getUpdates with this token.',
        }),
      );
      return;
    }

    console.error(
      JSON.stringify({
        level: 'error',
        scope,
        errorName: 'GrammyError',
        errorCode: err.error_code,
        method: err.method,
      }),
    );
    return;
  }

  if (err instanceof HttpError) {
    console.error(
      JSON.stringify({
        level: 'error',
        scope,
        errorName: 'HttpError',
        errorCode: null,
      }),
    );
    return;
  }

  const errorName =
    typeof err === 'object' && err !== null && 'name' in err && typeof err.name === 'string'
      ? err.name
      : 'UnknownError';
  console.error(
    JSON.stringify({
      level: 'error',
      scope,
      errorName,
      errorCode: null,
    }),
  );
}

export function createOrderBot(options: OrderBotOptions): OrderBotService {
  const {
    token,
    targetChatId,
    operators,
    journal,
    retryIntervalMs = 60_000,
  } = options;

  const bot = new Bot(token);

  bot.command('start', async (ctx) => {
    const chatId = String(ctx.chat.id);
    const userId = String(ctx.from?.id ?? '');
    await ctx.reply(
      [
        '👋 Бот прийому замовлень Hydronom активний.',
        `ID цього чату: ${chatId}`,
        userId ? `Ваш user_id: ${userId}` : '',
        '',
        'Використайте /chatid у робочій групі або приватному чаті, щоб дізнатися TELEGRAM_CHAT_ID та ORDER_OPERATORS для .env.',
      ]
        .filter(Boolean)
        .join('\n'),
    );
  });

  bot.command('chatid', async (ctx) => {
    const chatId = String(ctx.chat.id);
    const userId = String(ctx.from?.id ?? '');
    await ctx.reply(
      [
        `TELEGRAM_CHAT_ID=${chatId}`,
        userId ? `Ваш user_id (для ORDER_OPERATORS): ${userId}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    );
  });

  bot.on('callback_query:data', async (ctx) => {
    const parsed = parseOrderCallbackData(ctx.callbackQuery.data);
    if (!parsed) {
      await ctx.answerCallbackQuery();
      return;
    }

    const chatId = ctx.chat ? String(ctx.chat.id) : '';
    const userId = ctx.from.id;

    if (!canChangeOrderStatus(chatId, userId, operators, targetChatId)) {
      await ctx.answerCallbackQuery({
        text: 'У вас немає прав для зміни статусу замовлення.',
        show_alert: true,
      });
      return;
    }

    const outcome = journal.transitionStatus(parsed.orderId, parsed.nextStatus);
    if (!outcome.ok) {
      if (outcome.reason === 'not_found') {
        await ctx.answerCallbackQuery({
          text: 'Замовлення не знайдено в базі даних.',
          show_alert: true,
        });
        return;
      }

      // Якщо статус змінився раніше іншим оператором — синхронізуємо повідомлення
      if (outcome.order) {
        try {
          await ctx.editMessageText(formatOrderMessage(outcome.order), {
            reply_markup: {
              inline_keyboard: buildOrderInlineKeyboard(
                outcome.order.id,
                outcome.order.status,
                outcome.order.paymentMethod,
              ),
            },
          });
        } catch (err) {
          if (!(err instanceof GrammyError && err.description.includes('message is not modified'))) {
            logSafeBotError('callback_sync_message', err);
          }
        }
      }

      await ctx.answerCallbackQuery({
        text: 'Цей перехід статусу вже неактуальний.',
        show_alert: false,
      });
      return;
    }

    const updatedOrder = outcome.order;
    const updatedText = formatOrderMessage(updatedOrder);
    const updatedKeyboard = buildOrderInlineKeyboard(
      updatedOrder.id,
      updatedOrder.status,
      updatedOrder.paymentMethod,
    );

    try {
      await ctx.editMessageText(updatedText, {
        reply_markup: {
          inline_keyboard: updatedKeyboard,
        },
      });
    } catch (err) {
      if (!(err instanceof GrammyError && err.description.includes('message is not modified'))) {
        logSafeBotError('callback_edit_message', err);
      }
    }

    await ctx.answerCallbackQuery({
      text: outcome.changed ? 'Статус замовлення оновлено' : 'Статус уже встановлено',
    });
  });

  bot.catch((botErr) => {
    logSafeBotError('bot.catch', botErr.error);
  });

  let retryTimer: ReturnType<typeof setInterval> | null = null;
  let running = false;

  const runRetrySweep = async (): Promise<void> => {
    if (!targetChatId.trim()) return;
    try {
      await journal.retryPending(bot.api, targetChatId);
    } catch (err) {
      logSafeBotError('retry_sweep', err);
    }
  };

  return {
    bot,

    async start(): Promise<void> {
      if (running) return;
      running = true;

      try {
        await bot.api.setMyCommands([
          { command: 'start', description: 'Перевірити стан бота замовлень Hydronom' },
          { command: 'chatid', description: 'Показати TELEGRAM_CHAT_ID та ваш user_id' },
        ]);
      } catch (err) {
        logSafeBotError('setMyCommands', err);
      }

      // Одразу перевіряємо відкладені замовлення при старті і далі раз на 1 хвилину
      void runRetrySweep();
      retryTimer = setInterval(() => {
        void runRetrySweep();
      }, retryIntervalMs);
      retryTimer.unref?.();

      void bot
        .start({
          drop_pending_updates: false,
          onStart: (botInfo) => {
            console.log(
              JSON.stringify({
                level: 'info',
                event: 'telegram_bot_started',
                username: botInfo.username,
              }),
            );
          },
        })
        .catch((err) => {
          logSafeBotError('bot.start', err);
        });
    },

    async stop(): Promise<void> {
      if (retryTimer) {
        clearInterval(retryTimer);
        retryTimer = null;
      }
      if (!running) return;
      running = false;
      try {
        await bot.stop();
      } catch (err) {
        logSafeBotError('bot.stop', err);
      }
    },
  };
}
