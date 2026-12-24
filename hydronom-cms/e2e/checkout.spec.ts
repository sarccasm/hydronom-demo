import { randomUUID } from 'node:crypto'
import { expect, test, type APIRequestContext } from '@playwright/test'

async function getProduct(request: APIRequestContext, sku: string) {
  const response = await request.get(`/api/products?where[sku][equals]=${sku}&depth=0`)
  const { docs } = await response.json()
  expect(docs, `товар ${sku} має бути в тестовій базі`).toHaveLength(1)
  return docs[0] as { slug: string; stock: number }
}

function order(phone: string, item: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return {
    requestKey: randomUUID(),
    customer: { phone, lastName: 'Петренко', firstName: 'Олена' },
    delivery: { type: 'branch', city: 'м. Чернівці', destination: 'Відділення №1' },
    payment: { method: 'cod' },
    items: [{ color: 'Білий', quantity: 1, ...item }],
    ...extra,
  }
}

test('покупець проходить шлях від товару до сторінки замовлення', async ({ page, request }) => {
  // Нова пошта замінена заглушкою; усе інше назовні заблоковано.
  await page.route((url) => url.hostname !== 'localhost', (route) => route.abort())
  await page.route('**/api/novaposhta?*', (route) => {
    const isCity = new URL(route.request().url()).searchParams.get('kind') === 'city'
    return route.fulfill({
      json: isCity
        ? [{ Present: 'м. Чернівці, Чернівецька обл.', DeliveryCity: 'city-1', Warehouses: 1 }]
        : [{ Ref: 'w-1', Description: 'Відділення №1: вул. Тестова, 1', CategoryOfWarehouse: 'Branch' }],
    })
  })

  const product = await getProduct(request, 'T-CART')
  await page.goto(`/product/${product.slug}`)
  await page.getByRole('button', { name: '+', exact: true }).first().click()
  await page.getByRole('button', { name: 'Додати у кошик' }).first().click()
  await page.getByRole('button', { name: 'Кошик 2' }).click()
  await page.getByRole('button', { name: /Перейти до оформлення/ }).click()

  await page.getByPlaceholder('Петренко').fill('Петренко')
  await page.getByPlaceholder('Олена').fill('Олена')
  await page.getByPlaceholder('+380 XX XXX XX XX').fill('000 000 00 01')
  await page.getByPlaceholder('Почніть вводити місто...').fill('Чернівці')
  await page.getByRole('button', { name: 'м. Чернівці, Чернівецька обл.' }).click()
  await page.getByPlaceholder('Оберіть зі списку або введіть номер...').click()
  await page.getByRole('button', { name: /Відділення №1/ }).click()
  await page.getByRole('button', { name: /Післяплата/ }).click()
  await page.getByRole('button', { name: 'Підтвердити замовлення' }).click()

  await expect(page).toHaveURL(/\/order\/[a-f0-9]{32}$/)
  await expect(page.getByRole('heading', { name: /Замовлення №\d{4}/ })).toBeVisible()
  await expect(page.getByText('Отримано', { exact: true })).toBeVisible()
  await expect(page.getByText(/Сума замовлення 3\s?001/)).toBeVisible()

  expect((await getProduct(request, 'T-CART')).stock).toBe(3)
  const cart = await page.evaluate(() => localStorage.getItem('hydronom_cms_cart_v1'))
  expect(cart).toBe('[]')
})

test('повторне надсилання не створює друге замовлення і не списує товар двічі', async ({ request }) => {
  const before = (await getProduct(request, 'T-API')).stock
  const data = order('+380000000002', { productSku: 'T-API', quantity: 2 })
  const first = await (await request.post('/api/checkout', { data })).json()
  const second = await (await request.post('/api/checkout', { data })).json()

  expect(first).toMatchObject({ ok: true, totalAmount: 1400 })
  expect(second).toEqual(first)
  expect((await getProduct(request, 'T-API')).stock).toBe(before - 2)
})

test('останній товар не можна продати двічі', async ({ request }) => {
  const buy = (phone: string) => request.post('/api/checkout', { data: order(phone, { productSku: 'T-LAST' }) })
  expect((await buy('+380000000003')).status()).toBe(200)
  expect((await buy('+380000000004')).status()).toBe(409)
  expect((await getProduct(request, 'T-LAST')).stock).toBe(0)
})

test('ціну визначає база, а не браузер', async ({ request }) => {
  const stale = order('+380000000005', { productSku: 'T-API', expectedUnitPrice: 1 })
  expect((await request.post('/api/checkout', { data: stale })).status()).toBe(409)

  const forged = order('+380000000005', { productSku: 'T-API', unitPrice: 1, price: 1 }, { totalAmount: 1 })
  expect(await (await request.post('/api/checkout', { data: forged })).json()).toMatchObject({ totalAmount: 700 })
})

test('некоректне замовлення відхиляється і не чіпає склад', async ({ request }) => {
  const before = (await getProduct(request, 'T-API')).stock
  const phone = '+380000000006'
  const item = { productSku: 'T-API' }
  const invalid = {
    'латиниця в імені': order(phone, item, { customer: { phone, lastName: 'Petrenko', firstName: 'Olena' } }),
    'неповний телефон': order('12345', item),
    'порожній кошик': order(phone, item, { items: [] }),
    'невідома доставка': order(phone, item, { delivery: { type: 'drone', city: 'Чернівці', destination: '1' } }),
    'невідома оплата': order(phone, item, { payment: { method: 'crypto' } }),
    'невідомий товар': order(phone, { productSku: 'NOPE' }),
    "від'ємна кількість": order(phone, { ...item, quantity: -1 }),
  }
  for (const [name, data] of Object.entries(invalid)) {
    expect((await request.post('/api/checkout', { data })).status(), name).toBe(400)
  }
  expect((await getProduct(request, 'T-API')).stock).toBe(before)
})

test('ліміт за телефоном зупиняє масові замовлення', async ({ request }) => {
  const send = () => request.post('/api/checkout', { data: order('+380000000007', { productSku: 'NOPE' }) })
  for (let i = 0; i < 5; i += 1) expect((await send()).status()).toBe(400)
  const blocked = await send()
  expect(blocked.status()).toBe(429)
  expect(Number(blocked.headers()['retry-after'])).toBeGreaterThan(0)
})

test('список замовлень закритий для сторонніх', async ({ request }) => {
  expect((await request.get('/api/orders')).status()).toBe(403)
})
