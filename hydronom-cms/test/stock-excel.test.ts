import assert from 'node:assert/strict'
import test from 'node:test'
import writeExcelFile from 'write-excel-file/node'
import { readSheet } from 'read-excel-file/node'
import { parseCsvProducts } from '../src/lib/csv-parser.ts'
import { buildExportRows, rowsToCsv } from '../src/lib/excel.ts'
import { getPurchaseOptions } from '../src/lib/product-options.ts'

test('залишок з файлу: число, порожньо, помилка', () => {
  const [a, b, c] = parseCsvProducts('Артикул;Назва;Ціна;Залишок;Наявність\nA;Котел;100;7;\nB;Кран;50;;ні\nC;Труба;10;0;так')
  assert.deepEqual([a.stock, a.inStock], [7, true])
  assert.deepEqual([b.stock, b.inStock], [undefined, false])
  assert.deepEqual([c.stock, c.inStock], [0, false])
  assert.throws(() => parseCsvProducts('Артикул;Назва;Ціна;Залишок\nA;Котел;100;-1'), /залишок/)
})

test('залишок визначає доступність товару без варіантів', () => {
  assert.equal(getPurchaseOptions({ sku: 'A', inStock: true, stock: 0 })[0].available, false)
  assert.equal(getPurchaseOptions({ sku: 'A', inStock: true, stock: 5 })[0].stock, 5)
  assert.equal(getPurchaseOptions({ sku: 'A', inStock: true, stock: null })[0].stock, null)
})

test('експорт в Excel і зворотний імпорт нічого не губить', async () => {
  const rows = buildExportRows([{
    sku: '0012', title: 'Котел "Еко"; 24 кВт', price: 48900.5, oldPrice: null, stock: 3, inStock: true,
    category: 'Опалення > Котли', brand: 'Vaillant', colors: [{ name: 'Білий' }, { name: 'Хром' }],
    imageUrl: '/assets/a.jpg', description: 'Рядок\nдругий', specifications: [{ key: 'Потужність', value: '24 кВт' }],
  }])
  const data = rows.map((row) => row.map((value) =>
    value === null || value === '' ? null : typeof value === 'number' ? { value, type: Number } : { value, type: String }))
  const buffer = await writeExcelFile(data).toBuffer()
  const [item] = parseCsvProducts(rowsToCsv(await readSheet(buffer)))
  assert.equal(item.sku, '0012')
  assert.equal(item.title, 'Котел "Еко"; 24 кВт')
  assert.deepEqual([item.price, item.stock, item.oldPrice], [48900.5, 3, null])
  assert.equal(item.category, 'Опалення > Котли')
  assert.deepEqual(item.colors, ['Білий', 'Хром'])
  assert.deepEqual(item.extraSpecs, [{ key: 'Потужність', value: '24 кВт' }])
})
