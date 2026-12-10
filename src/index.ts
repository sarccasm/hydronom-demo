import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createProductCatalog, type ProductCatalog } from './catalog.ts';
import { createOrderBot } from './order-bot.ts';
import { parseOperatorIds } from './order-format.ts';
import {
  OrderDeliveryPending,
  openOrderJournal,
  type OrderJournal,
  type TelegramSendApi,
} from './order-journal.ts';
import { OrderValidationError, validateOrderPayload } from './order.ts';

const MAX_BODY_BYTES = 128 * 1024; // 128 KB

export interface HttpHandlerDependencies {
  catalog: ProductCatalog;
  journal: OrderJournal;
  chatId: string;
  telegramApi?: TelegramSendApi | null;
  corsOrigin: string;
}

function setCorsHeaders(res: ServerResponse, corsOrigin: string): void {
  res.setHeader('Access-Control-Allow-Origin', corsOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Idempotency-Key');
  res.setHeader('Access-Control-Max-Age', '86400');
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  body: Record<string, unknown>,
  corsOrigin: string,
): void {
  setCorsHeaders(res, corsOrigin);
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
  });
  res.end(payload);
}

async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk: Buffer) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        reject(new OrderValidationError('Тіло запиту перевищує максимально допустимий розмір.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        reject(new OrderValidationError('Тіло запиту порожнє. Очікується JSON.'));
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new OrderValidationError('Некоректний формат JSON у тілі запиту.'));
      }
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

export function createApiHttpServer(deps: HttpHandlerDependencies): Server {
  const { catalog, journal, chatId, telegramApi = null, corsOrigin } = deps;

  return createServer(async (req, res) => {
    const method = req.method ?? 'GET';
    const rawUrl = req.url ?? '/';
    const pathname = new URL(rawUrl, 'http://localhost').pathname;

    if (method === 'OPTIONS') {
      setCorsHeaders(res, corsOrigin);
      res.writeHead(204);
      res.end();
      return;
    }

    if (method === 'GET' && pathname === '/api/products') {
      try {
        const products = catalog.getProducts();
        sendJson(res, 200, { ok: true, products }, corsOrigin);
      } catch {
        sendJson(
          res,
          500,
          { ok: false, error: 'Не вдалося завантажити каталог товарів.' },
          corsOrigin,
        );
      }
      return;
    }

    if (method === 'POST' && pathname === '/api/orders') {
      try {
        const rawPayload = await readJsonBody(req);
        const validated = validateOrderPayload(rawPayload, catalog);

        try {
          const saved = await journal.submitOrder(validated, chatId, telegramApi);
          sendJson(
            res,
            200,
            {
              ok: true,
              orderId: saved.id,
              totalAmount: saved.totalAmount,
            },
            corsOrigin,
          );
        } catch (deliveryErr) {
          if (deliveryErr instanceof OrderDeliveryPending) {
            // Замовлення вже надійно збережено в SQLite — клієнту повертаємо 200 OK
            sendJson(
              res,
              200,
              {
                ok: true,
                orderId: deliveryErr.orderId,
                totalAmount: deliveryErr.totalAmount,
              },
              corsOrigin,
            );
            return;
          }
          throw deliveryErr;
        }
      } catch (err) {
        if (err instanceof OrderValidationError) {
          sendJson(res, 400, { ok: false, error: err.message }, corsOrigin);
          return;
        }

        const errorName =
          typeof err === 'object' && err !== null && 'name' in err && typeof err.name === 'string'
            ? err.name
            : 'InternalError';
        console.error(
          JSON.stringify({
            level: 'error',
            event: 'http_order_submit_error',
            errorName,
          }),
        );
        sendJson(
          res,
          500,
          { ok: false, error: 'Внутрішня помилка сервера під час обробки замовлення.' },
          corsOrigin,
        );
      }
      return;
    }

    sendJson(res, 404, { ok: false, error: 'Маршрут не знайдено.' }, corsOrigin);
  });
}

export async function startApplication(): Promise<void> {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
  if (!token) {
    console.error(
      'Помилка запуску: змінна середовища TELEGRAM_BOT_TOKEN не задана. Вкажіть токен бота в .env та запустіть сервіс повторно.',
    );
    process.exit(1);
  }

  const chatId = (process.env.TELEGRAM_CHAT_ID ?? '').trim();
  if (!chatId) {
    console.warn(
      'Попередження: TELEGRAM_CHAT_ID не задано. Замовлення зберігатимуться в SQLite; використайте команду /chatid у боті, щоб отримати ID чату.',
    );
  }

  const operators = parseOperatorIds(process.env.ORDER_OPERATORS);
  const csvPath = (process.env.PRODUCTS_CSV_PATH ?? 'data/products.csv').trim() || 'data/products.csv';
  const dbPath = (process.env.ORDER_DB_PATH ?? 'data/orders.sqlite').trim() || 'data/orders.sqlite';
  const corsOrigin = (process.env.CORS_ORIGIN ?? '*').trim() || '*';

  const rawPort = process.env.PORT ? Number(process.env.PORT) : 3001;
  const port = Number.isInteger(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 3001;

  const catalog = createProductCatalog(csvPath);
  const journal = openOrderJournal(dbPath);
  const botService = createOrderBot({
    token,
    targetChatId: chatId,
    operators,
    journal,
  });

  const server = createApiHttpServer({
    catalog,
    journal,
    chatId,
    telegramApi: botService.bot.api,
    corsOrigin,
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, () => {
      server.removeListener('error', reject);
      resolve();
    });
  });

  console.log(
    JSON.stringify({
      level: 'info',
      event: 'http_server_listening',
      port,
      csvPath,
      dbPath,
    }),
  );

  await botService.start();

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;

    console.log(JSON.stringify({ level: 'info', event: 'shutdown_initiated', signal }));

    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });

    await botService.stop();
    journal.close();

    console.log(JSON.stringify({ level: 'info', event: 'shutdown_completed' }));
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

const isDirectExecution =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  startApplication().catch((err) => {
    const errorName = err instanceof Error ? err.name : 'StartupError';
    const reason = err instanceof Error ? err.message : 'Unknown startup failure';
    console.error(
      JSON.stringify({
        level: 'fatal',
        event: 'startup_failed',
        errorName,
        reason,
      }),
    );
    process.exit(1);
  });
}
