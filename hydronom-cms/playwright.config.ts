import { randomBytes } from 'node:crypto'
import { defineConfig, devices } from '@playwright/test'

const baseURL = 'http://localhost:3100'

export default defineConfig({
  testDir: './e2e',
  // SQLite одна на всі тести, тому йдемо по черзі.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { ...devices['Desktop Chrome'], baseURL, locale: 'uk-UA', trace: 'retain-on-failure' },
  webServer: {
    // Потрібна готова збірка: `npm run test:e2e` робить її сам.
    command: 'node e2e/reset-db.mjs && next start -p 3100',
    url: `${baseURL}/katalog`,
    timeout: 120_000,
    // Чужий сервер на цьому порту міг би працювати зі справжньою базою.
    reuseExistingServer: false,
    // Порожні значення перекривають .env: тести не чіпають робочу базу і не пишуть у Telegram.
    env: {
      DATABASE_URI: 'file:./data/e2e.db',
      PAYLOAD_SECRET: randomBytes(32).toString('hex'),
      NEXT_PUBLIC_SITE_URL: baseURL,
      AUTO_SEED_CSV: 'true',
      PRODUCTS_CSV_PATH: 'e2e/fixtures/products.csv',
      TELEGRAM_BOT_TOKEN: '',
      TELEGRAM_CHAT_ID: '',
      OWNER_EMAIL: '',
      OWNER_PASSWORD: '',
      TRUST_PROXY: 'false',
      CHECKOUT_LIMIT_PER_PHONE: '5',
    },
  },
})
