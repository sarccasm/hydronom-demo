import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { en } from '@payloadcms/translations/languages/en'
import { uk } from '@payloadcms/translations/languages/uk'
import { buildConfig } from 'payload'
import sharp from 'sharp'

import { Brands } from './collections/Brands'
import { Categories } from './collections/Categories'
import { Media } from './collections/Media'
import { Orders } from './collections/Orders'
import { Products } from './collections/Products'
import { Users } from './collections/Users'
import { autoSeedIfDatabaseEmpty } from './lib/csv-importer'
import { ensureOwnerFromEnv } from './lib/owner-bootstrap'
import { startOrderMaintenance } from './lib/order-maintenance'
import { resolvePayloadSecret } from './lib/security-config'
import { initTelegramOrderBot } from './lib/telegram-sync'
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  routes: {
    // Адреса адмінки не публічна: /admin більше не існує. Папка app/(payload)/panel-7h2q9k має збігатися з цим шляхом.
    admin: '/panel-7h2q9k',
  },
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
      importMapFile: path.resolve(dirname, 'app/(payload)/panel-7h2q9k/importMap.js'),
    },
    meta: {
      titleSuffix: '— Hydronom CRM & Адмінка',
    },
    components: {
      beforeDashboard: ['/components/admin/AdminCsvImporter#AdminCsvImporter'],
    },
  },
  i18n: {
    supportedLanguages: { uk, en },
    fallbackLanguage: 'uk',
  },
  collections: [Orders, Products, Categories, Brands, Media, Users],
  // Публічний REST не вкладає зв'язки глибше за 3 рівні: захист від важких запитів.
  maxDepth: 3,
  editor: lexicalEditor(),
  secret: resolvePayloadSecret(),
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteAdapter({
    migrationDir: path.resolve(dirname, 'migrations'),
    // У продакшені таблиці створюють і оновлюють міграції; у розробці Payload робить це сам.
    prodMigrations: migrations,
    transactionOptions: {},
    client: {
      url: process.env.DATABASE_URI || 'file:./data/hydronom.db',
    },
  }),
  sharp,
  onInit: async (payload) => {
    await ensureOwnerFromEnv(payload)
    await autoSeedIfDatabaseEmpty(payload)
    await initTelegramOrderBot(payload)
    startOrderMaintenance(payload)
  },
})
