import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { getCartRecommendations } from '../src/lib/cart-recommendations.ts'
import { startingPrice, suggestCategories, suggestProducts } from '../src/lib/search-suggest.ts'

const make = (sku: string, title: string, categoryTitle: string, extra: Record<string, unknown> = {}) => ({
  id: sku, sku, slug: sku.toLowerCase(), title, brandTitle: String(extra.brandTitle ?? 'Brand'), categoryTitle,
  description: String(extra.description ?? ''), imageUrl: '/x.jpg', inStock: extra.inStock !== false,
  relatedProductIds: (extra.related as string[] | undefined) ?? [],
  purchaseOptions: [{ sku, price: Number(extra.price ?? 100), available: extra.inStock !== false, finish: '' }],
}) as any

const catalog = [
  make('HD-1', 'Газовий котел Vaillant 24 кВт', 'Котли', { brandTitle: 'Vaillant', price: 48900 }),
  make('HD-2', 'Колектор Valtec на 4 виходи', 'Опалювальна арматура', { brandTitle: 'Valtec' }),
  make('HD-3', 'Група безпеки Watts для котла', 'Опалювальна арматура', { brandTitle: 'Watts' }),
  make('HD-4', 'Кімнатний термостат Honeywell', 'Кімнатні термостати', { brandTitle: 'Honeywell' }),
  make('HD-5', 'Контролер опалення Zont', 'Контролери та реле', { brandTitle: 'Zont' }),
  make('HD-6', 'Циркуляційний насос Grundfos', 'Циркуляційні насоси', { brandTitle: 'Grundfos' }),
  make('HD-7', 'Кульовий кран Itap', 'Крани та вентилі', { brandTitle: 'Itap', inStock: false }),
]

describe('підказки пошуку', () => {
  it('перші літери показують товари, що починаються з них, раніше за збіги всередині слова', () => {
    const titles = suggestProducts(catalog, 'ко').map((p: any) => p.title)
    // Слова, що починаються з «ко», йдуть першими; «Кульовий кран» (ко лише всередині слова не збігається взагалі).
    assert.deepEqual(titles.slice(0, 2), ['Колектор Valtec на 4 виходи', 'Контролер опалення Zont'])
    assert.ok(titles.includes('Газовий котел Vaillant 24 кВт'))
    assert.ok(!titles.includes('Кульовий кран Itap'))
  })

  it('шукає за брендом, артикулом без дефіса і кількома словами', () => {
    assert.equal((suggestProducts(catalog, 'val')[0] as any).sku, 'HD-2')
    assert.equal((suggestProducts(catalog, 'hd3')[0] as any).sku, 'HD-3')
    assert.equal((suggestProducts(catalog, 'газ vai')[0] as any)?.sku, 'HD-1')
    assert.equal(suggestProducts(catalog, 'газ nord').length, 0)
  })

  it('порожній запит нічого не підказує, ліміт працює', () => {
    assert.deepEqual(suggestProducts(catalog, '   '), [])
    assert.equal(suggestProducts(catalog, 'к', 2).length, 2)
  })

  it('категорії підказуються за початком слова, ціна береться найнижча доступна', () => {
    const tree = [{ title: 'Опалення', slug: 'opalennya', children: [{ title: 'Котли', slug: 'kotly' }, { title: 'Радіатори', slug: 'radiatory' }] }]
    assert.deepEqual(suggestCategories(tree, 'кот').map((c) => c.slug), ['kotly'])
    assert.deepEqual(suggestCategories(tree, 'оп').map((c) => c.slug), ['opalennya'])
    assert.equal(startingPrice(catalog[0]), 48900)
  })
})

describe('добавки до кошика', () => {
  it('до котла пропонує групу безпеки, термостат і насос', () => {
    const picks = getCartRecommendations(catalog, [{ sku: 'HD-1' }]).map((r: any) => r.product.sku)
    assert.deepEqual(picks, ['HD-3', 'HD-4', 'HD-6'])
  })

  it('не повторює товари з кошика і пропускає ті, що не в наявності', () => {
    const picks = getCartRecommendations(catalog, [{ sku: 'HD-1' }, { sku: 'HD-3' }]).map((r: any) => r.product.sku)
    assert.ok(!picks.includes('HD-1') && !picks.includes('HD-3') && !picks.includes('HD-7'))
  })

  it('ручні пов\'язані товари мають пріоритет', () => {
    const custom = [make('A', 'Котел', 'Котли', { related: ['B'] }), make('B', 'Особлива добавка', 'Інше'), ...catalog.slice(1)]
    assert.equal((getCartRecommendations(custom, [{ sku: 'A' }])[0] as any).product.sku, 'B')
  })

  it('не більше трьох, а для невідомої категорії без ручних зв\'язків порожньо', () => {
    assert.ok(getCartRecommendations(catalog, [{ sku: 'HD-1' }, { sku: 'HD-6' }, { sku: 'HD-5' }]).length <= 3)
    assert.deepEqual(getCartRecommendations([make('X', 'Щось', 'Нове')], [{ sku: 'X' }]), [])
  })
})
