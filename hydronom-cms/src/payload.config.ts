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
import { startOrderMaintenance } from './lib/order-maintenance'
import { resolvePayloadSecret } from './lib/security-config'
import { initTelegramOrderBot } from './lib/telegram-sync'
import { migrations } from './migrations'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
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
    await autoSeedIfDatabaseEmpty(payload)
    await initTelegramOrderBot(payload)
    startOrderMaintenance(payload)
  },
})
