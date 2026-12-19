import assert from 'node:assert/strict'
import test from 'node:test'
import type { Payload } from 'payload'
import { detectBrandInTitle, parseCsvProducts } from '../src/lib/csv-parser.ts'
import { importProductsFromCsvText } from '../src/lib/csv-importer.ts'

// Невеликий зразок звіту 1С «Поточні залишки»: назва й дата над шапкою, службові рядки між товарами
const REPORT_1C = [
  ['КАТЕГОРІЯ--ЗМІШУВАЧІ ДЛЯ КУХНІ', '', '', '', '10.12.2026 14:39:17'],
  ['', '', '', '', ''],
  ['Код', 'Назва', 'Артикул', 'Осн. од.вим', 'Ціна\nреаліз.'],
  ['Тогівельна зала[1]', '', '', '', ''],
  ['13269', 'Змішувач кухня  EKO4A-01 GUNGREY Wezer ', 'у назві', 'шт', '850.0'],
  ['14286', 'Змішувач кухня чорний SBQ-203S-BB Globus Lux  ', 'у назві', 'шт', '1780.0'],
  ['', 'КАТЕГОРІЯ--ЗМІШУВАЧІ ДЛЯ КУХНІ--ПІДКАТЕГОРІЯ - ОСМОС', '', '', ''],
  ['5136', 'Змішувач кухня поворотний 31-107-32 Невідомий', 'у назві', 'шт', '1 070,50'],
]
  .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(';'))
  .join('\n')

const BRANDS = ['Wezer', 'Globus Lux', 'Lux']

test('1С: шапка знаходиться під назвою звіту, «Ціна реаліз.» — це ціна, «Код» — артикул', () => {
  const rows = parseCsvProducts(REPORT_1C, { knownBrands: BRANDS })
  assert.deepEqual(rows.map((row) => row.sku), ['13269', '14286', '5136'])
  assert.deepEqual(rows.map((row) => row.price), [850, 1780, 1070.5])
  assert.equal(rows[0].title, 'Змішувач кухня EKO4A-01 GUNGREY Wezer')
})

test('1С: одиниця виміру не потрапляє в характеристики', () => {
  const rows = parseCsvProducts(REPORT_1C, { knownBrands: BRANDS })
  assert.deepEqual(rows[0].extraSpecs, [])
  assert.equal(rows[0].provided.has('specs'), false)
})

test('1С: бренд береться з кінця назви, довший бренд має перевагу', () => {
  const rows = parseCsvProducts(REPORT_1C, { knownBrands: BRANDS })
  assert.equal(rows[0].brand, 'Wezer')
  assert.equal(rows[1].brand, 'Globus Lux')
  // невідомий бренд: стара поведінка, бренд за замовчуванням, і для існуючих товарів він не передається
  assert.equal(rows[2].brand, 'Hydronom')
  assert.equal(rows[2].provided.has('brand'), false)
  assert.equal(detectBrandInTitle('Кран ABCWezer', ['Wezer']), undefined)
})

test('1С: категорія береться з назви звіту, але не вважається переданою', () => {
  const rows = parseCsvProducts(REPORT_1C, { knownBrands: BRANDS })
  assert.equal(rows[0].category, 'Змішувачі для кухні')
  assert.equal(rows[0].provided.has('category'), false)
})

test('звичайний файл без 1С працює як раніше', () => {
  const [row] = parseCsvProducts('id,title,price,category,brand\nA1,Котел,100,Опалення,Vaillant\n')
  assert.deepEqual([row.sku, row.category, row.brand], ['A1', 'Опалення', 'Vaillant'])
  assert.equal(row.provided.has('category'), true)
  assert.equal(row.provided.has('brand'), true)
})

test('без шапки з артикулом, назвою і ціною повідомляє про відсутні колонки', () => {
  assert.throws(() => parseCsvProducts('a;b\n1;2\n3;4'), /обов’язкові колонки/)
})

// Мінімальний Payload: пам'ять замість бази, щоб перевірити, що саме імпорт записує
function fakePayload(existing: Record<string, unknown>[]) {
  const calls: { op: 'create' | 'update'; collection: string; data: Record<string, unknown> }[] = []
  const stores: Record<string, Record<string, unknown>[]> = {
    products: existing, categories: [], brands: [{ id: 1, title: 'Wezer', slug: 'wezer' }],
  }
  let nextId = 100
  const payload = {
    async find({ collection, where }: { collection: string; where?: Record<string, { equals?: unknown }> }) {
      const docs = (stores[collection] ?? []).filter((doc) =>
        Object.entries(where ?? {}).every(([key, cond]) => cond.equals === undefined || doc[key] === cond.equals))
      return { docs }
    },
    async create({ collection, data }: { collection: string; data: Record<string, unknown> }) {
      calls.push({ op: 'create', collection, data })
      const doc = { id: nextId++, ...data }
      stores[collection] = [...(stores[collection] ?? []), doc]
      return doc
    },
    async update({ collection, id, data }: { collection: string; id: unknown; data: Record<string, unknown> }) {
      calls.push({ op: 'update', collection, data })
      return { id, ...data }
    },
  }
  return { payload: payload as unknown as Payload, calls }
}

test('1С: імпорт існуючого товару змінює ціну й назву, але не фото, опис, колір і категорію', async () => {
  const { payload, calls } = fakePayload([{ id: 7, sku: '13269', imageUrl: '/own.jpg', description: 'Мій опис' }])
  const report = await importProductsFromCsvText(payload, REPORT_1C)
  assert.deepEqual([report.created, report.updated], [2, 1])

  const update = calls.find((call) => call.op === 'update' && call.collection === 'products')!
  assert.equal(update.data.price, 850)
  assert.equal(update.data.brand, 1, 'бренд Wezer уже є: беремо його id')
  for (const field of ['imageUrl', 'description', 'colors', 'category', 'inStock', 'material', 'specifications']) {
    assert.equal(field in update.data, false, `${field} не має перезаписуватись`)
  }
})

test('1С: нові товари отримують категорію зі звіту, бренд із назви і стандартні значення', async () => {
  const { payload, calls } = fakePayload([])
  await importProductsFromCsvText(payload, REPORT_1C)
  const categories = calls.filter((call) => call.collection === 'categories').map((call) => call.data.title)
  assert.deepEqual(categories, ['Змішувачі для кухні'])
  const created = calls.filter((call) => call.op === 'create' && call.collection === 'products')
  assert.equal(created.length, 3)
  assert.equal(created[0].data.inStock, true)
  assert.equal(created[0].data.imageUrl, '/assets/faucet-chrome.jpg')
  const brands = calls.filter((call) => call.collection === 'brands').map((call) => call.data.title)
  assert.deepEqual(brands.sort(), ['Globus Lux', 'Hydronom'])
})
