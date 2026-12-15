import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  breadcrumbTrail,
  buildCategoryTree,
  findNode,
  subtreeSlugs,
  type FlatCategory,
} from '../src/lib/category-tree.ts'
import { parseCsvProducts, splitCategoryPath } from '../src/lib/csv-parser.ts'
import { buildSpecFacets, matchesSpecSelection } from '../src/lib/spec-facets.ts'
import { createSingleFlightCache, TtlCache } from '../src/lib/ttl-cache.ts'

const cat = (id: number, title: string, slug: string, parentId: number | null, sortOrder = 100): FlatCategory => ({
  id, title, slug, description: '', imageUrl: '', sortOrder, parentId, filterSpecs: [],
})

describe('дерево категорій', () => {
  const flat = [
    cat(1, 'Опалення', 'opalennia', null, 10),
    cat(2, 'Котли', 'kotly', 1, 20),
    cat(3, 'Радіатори', 'radiatory', 1, 10),
    cat(4, 'Насоси', 'nasosy', null, 20),
  ]
  const counts = new Map([['kotly', 3], ['radiatory', 2], ['nasosy', 4]])
  const images = new Map([['radiatory', '/a.jpg']])
  const tree = buildCategoryTree(flat, counts, images)

  it('збирає кореневі розділи і підкатегорії за порядком сортування', () => {
    assert.deepEqual(tree.map((n) => n.slug), ['opalennia', 'nasosy'])
    assert.deepEqual(tree[0].children.map((n) => n.slug), ['radiatory', 'kotly'])
  })

  it('рахує товари в усьому піддереві', () => {
    assert.equal(tree[0].count, 5)
    assert.equal(tree[1].count, 4)
  })

  it('бере картинку першого товару, а потім запасну', () => {
    assert.equal(tree[0].imageUrl, '/a.jpg')
    assert.equal(tree[1].imageUrl, '/assets/category-placeholder.svg')
  })

  it('знаходить категорію, шлях і слаги нащадків', () => {
    assert.equal(findNode(tree, 'kotly')?.title, 'Котли')
    assert.deepEqual(breadcrumbTrail(tree, 'kotly').map((n) => n.slug), ['opalennia', 'kotly'])
    assert.deepEqual(subtreeSlugs(tree[0]).sort(), ['kotly', 'opalennia', 'radiatory'])
    assert.deepEqual(breadcrumbTrail(tree, 'nope'), [])
  })

  it('не зависає на циклі батьківських посилань', () => {
    const loop = buildCategoryTree([cat(1, 'A', 'a', 2), cat(2, 'B', 'b', 1)], new Map(), new Map())
    assert.equal(loop.length >= 1, true)
  })
})

describe('фільтри за характеристиками', () => {
  const p = (...pairs: Array<[string, string]>) => ({
    specifications: pairs.map(([key, value]) => ({ key, value })),
  })
  const products = [
    p(['Потужність', '24 кВт'], ['Тип палива', 'Газ'], ['Колір', 'Білий']),
    p(['Потужність', '24 кВт'], ['Тип палива', 'Газ']),
    p(['Потужність', '30 кВт'], ['Тип палива', 'Електро']),
    p(['Унікальне', 'x']),
  ]

  it('автоматично підбирає корисні фільтри і рахує значення', () => {
    const facets = buildSpecFacets(products)
    assert.deepEqual(facets.map((f) => f.label), ['Потужність', 'Тип палива'])
    assert.deepEqual(facets[0].values, [{ value: '24 кВт', count: 2 }, { value: '30 кВт', count: 1 }])
  })

  it('пропускає службові характеристики та ті, що не розрізняють товари', () => {
    const labels = buildSpecFacets(products).map((f) => f.label)
    assert.equal(labels.includes('Колір'), false)
    assert.equal(labels.includes('Унікальне'), false)
  })

  it('налаштовані власником ключі мають пріоритет і порядок', () => {
    const facets = buildSpecFacets(products, ['тип палива', 'Унікальне'])
    assert.deepEqual(facets.map((f) => f.label), ['Тип палива', 'Унікальне'])
  })

  it('фільтрує товари за вибраними значеннями', () => {
    const gas = { 'тип палива': ['Газ'] }
    assert.equal(products.filter((x) => matchesSpecSelection(x, gas)).length, 2)
    const both = { 'тип палива': ['Газ'], потужність: ['30 кВт'] }
    assert.equal(products.filter((x) => matchesSpecSelection(x, both)).length, 0)
    assert.equal(products.filter((x) => matchesSpecSelection(x, {})).length, 4)
  })
})

describe('CSV: категорії та стара ціна', () => {
  it('розбирає шлях категорії', () => {
    assert.deepEqual(splitCategoryPath('Опалення > Котли'), ['Опалення', 'Котли'])
    assert.deepEqual(splitCategoryPath(' Насоси '), ['Насоси'])
    assert.deepEqual(splitCategoryPath(''), [])
  })

  it('читає стару ціну для акцій і знімає акцію порожньою клітинкою', () => {
    const csv = 'id,title,price,old_price,category\nA1,Товар А,100,150,Опалення > Котли\nA2,Товар Б,100,,Насоси\nA3,Товар В,100,90,Насоси\n'
    const [a, b, c] = parseCsvProducts(csv)
    assert.equal(a.oldPrice, 150)
    assert.equal(a.category, 'Опалення > Котли')
    assert.equal(b.oldPrice, null)
    assert.equal(c.oldPrice, null)
  })

  it('без колонки old_price стару ціну не чіпає', () => {
    const [row] = parseCsvProducts('id,title,price\nA1,Товар,100\n')
    assert.equal(row.oldPrice, undefined)
  })

  it('додаткові колонки лишаються характеристиками товару', () => {
    const [row] = parseCsvProducts('id,title,price,Потужність\nA1,Котел,100,24 кВт\n')
    assert.deepEqual(row.extraSpecs, [{ key: 'Потужність', value: '24 кВт' }])
  })
})

describe('короткий кеш', () => {
  it('TtlCache віддає значення до кінця терміну і прибирає зайве', () => {
    const cache = new TtlCache<number>(1000, 2)
    cache.set('a', 1, 0)
    assert.equal(cache.get('a', 999), 1)
    assert.equal(cache.get('a', 1000), undefined)
    cache.set('x', 1, 0); cache.set('y', 2, 0); cache.set('z', 3, 0)
    assert.equal(cache.get('x', 1), undefined)
    assert.equal(cache.get('z', 1), 3)
  })

  it('об’єднує паралельні запити в один', async () => {
    let calls = 0
    const cache = createSingleFlightCache<number>(1000)
    const load = async () => { calls += 1; await new Promise((r) => setTimeout(r, 10)); return calls }
    const results = await Promise.all([cache.get(load), cache.get(load), cache.get(load)])
    assert.deepEqual(results, [1, 1, 1])
    assert.equal(calls, 1)
    assert.equal(await cache.get(load), 1)
  })

  it('після invalidate читає заново, а застарілий результат не кешується', async () => {
    let n = 0
    const cache = createSingleFlightCache<number>(10_000)
    const slow = cache.get(async () => { await new Promise((r) => setTimeout(r, 20)); return ++n })
    cache.invalidate()
    await slow
    assert.equal(await cache.get(async () => ++n), 2)
  })
})
