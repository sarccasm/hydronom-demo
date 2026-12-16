import crypto from 'node:crypto'
import configPromise from '@payload-config'
import { NextResponse } from 'next/server'
import { getPayload, type Payload } from 'payload'
import type { Product } from '@/payload-types'
import { syncOrderWithTelegram } from '@/lib/telegram-sync'
import { getPurchaseOptions, resolvePurchase } from '@/lib/product-options'
import { getCheckoutLimiters, getClientIp } from '@/lib/rate-limit'

const CYRILLIC_NAME_RE = /^(?=.*[А-ЯІЇЄҐа-яіїєґЁё])[А-ЯІЇЄҐа-яіїєґЁё'’ʼ\- ]{2,80}$/
const VALID_DELIVERY = new Set(['branch', 'postomat', 'courier', 'pickup'])
const VALID_PAYMENT = new Set(['cod', 'iban'])

function normalizeUaPhone(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new Error('Вкажіть номер телефону у форматі +380XXXXXXXXX.')
  }
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('380')) return `+${digits}`
  if (digits.length === 10 && digits.startsWith('0')) return `+38${digits}`
  const cleaned = raw.replace(/[\s()-]/g, '')
  if (!/^\+380\d{9}$/.test(cleaned)) {
    throw new Error('Невірний формат телефону. Очікується український номер +380XXXXXXXXX.')
  }
  return cleaned
}

function isDatabaseBusy(error: unknown): boolean {
  return error instanceof Error &&
    (/SQLITE_BUSY|database is locked/i.test(error.message) || isDatabaseBusy(error.cause))
}

async function withCheckoutTransaction(
  payload: Payload,
  run: (transactionID: number | string) => Promise<NextResponse>,
): Promise<NextResponse> {
  for (let attempt = 0; ; attempt += 1) {
    let id: number | string | null | undefined
    try {
      id = await payload.db.beginTransaction()
      if (id == null) throw new Error('Checkout requires a database transaction')
      const response = await run(id)
      if (response.ok) await payload.db.commitTransaction(id)
      else await payload.db.rollbackTransaction(id)
      return response
    } catch (error) {
      if (id != null) await payload.db.rollbackTransaction(id)
      if (attempt >= 3 || !isDatabaseBusy(error)) throw error
      await new Promise((resolve) => setTimeout(resolve, 30 * (attempt + 1)))
    }
  }
}

export async function POST(request: Request) {
  try {
    const parsed: unknown = await request.json().catch(() => null)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return NextResponse.json({ ok: false, error: 'Некоректні дані замовлення.' }, { status: 400 })
    }
    const body = parsed as Record<string, unknown>
    const payload = await getPayload({ config: configPromise })

    const requestKey =
      typeof body.requestKey === 'string' && body.requestKey.trim()
        ? body.requestKey.trim().slice(0, 128)
        : null

    const customer = (body.customer ?? {}) as Record<string, unknown>
    const delivery = (body.delivery ?? {}) as Record<string, unknown>
    const payment = (body.payment ?? {}) as Record<string, unknown>
    const rawItems = Array.isArray(body.items) ? body.items : []

    const phone = normalizeUaPhone(customer.phone)
    const lastName = typeof customer.lastName === 'string' ? customer.lastName.trim() : ''
    const firstName = typeof customer.firstName === 'string' ? customer.firstName.trim() : ''

    if (!CYRILLIC_NAME_RE.test(lastName) || !CYRILLIC_NAME_RE.test(firstName)) {
      return NextResponse.json(
        { ok: false, error: "Прізвище та ім'я мають бути заповнені кирилицею (мінімум 2 літери)." },
        { status: 400 },
      )
    }

    const deliveryType = typeof delivery.type === 'string' ? delivery.type : ''
    const city = typeof delivery.city === 'string' ? delivery.city.trim() : ''
    const destination = typeof delivery.destination === 'string' ? delivery.destination.trim() : ''

    if (!VALID_DELIVERY.has(deliveryType) || city.length < 2 || city.length > 200 ||
      destination.length < 1 || destination.length > 300) {
      return NextResponse.json(
        { ok: false, error: 'Заповніть спосіб доставки, місто та відділення / адресу.' },
        { status: 400 },
      )
    }

    const paymentMethod = typeof payment.method === 'string' ? payment.method : ''
    if (!VALID_PAYMENT.has(paymentMethod)) {
      return NextResponse.json(
        { ok: false, error: 'Некоректний спосіб оплати.' },
        { status: 400 },
      )
    }

    if (rawItems.length === 0) {
      return NextResponse.json(
        { ok: false, error: 'Кошик замовлення порожній.' },
        { status: 400 },
      )
    }

    if (rawItems.length > 100) {
      return NextResponse.json({ ok: false, error: 'Забагато позицій у кошику.' }, { status: 400 })
    }

    // Захист від масових фальшивих замовлень, які блокують залишки на складі
    const limiters = getCheckoutLimiters()
    const clientIp = getClientIp(request.headers)
    const ipKey = clientIp === 'unknown' ? null : clientIp
    const retryAfterMs = Math.max(
      ipKey ? limiters.byIp.retryAfterMs(ipKey) : 0,
      limiters.byPhone.retryAfterMs(phone),
    )
    if (retryAfterMs > 0) {
      // Повтор того самого запиту (той самий requestKey) не рахується як нове замовлення
      const replay = requestKey
        ? await payload.find({
            collection: 'orders',
            where: { requestKey: { equals: requestKey } },
            limit: 1,
            overrideAccess: true,
            depth: 0,
          })
        : null
      if (!replay?.docs[0]) {
        return NextResponse.json(
          { ok: false, error: 'Забагато замовлень за короткий час. Спробуйте пізніше або зателефонуйте нам.' },
          { status: 429, headers: { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) } },
        )
      }
    } else {
      if (ipKey) limiters.byIp.record(ipKey)
      limiters.byPhone.record(phone)
    }

    let createdOrderId: number | undefined
    const response = await withCheckoutTransaction(payload, async (transactionID) => {
      createdOrderId = undefined
      const req = { transactionID }
      // Ідемпотентність: якщо замовлення з таким requestKey вже збережене — повертаємо його без дублювання
      if (requestKey) {
        const existing = await payload.find({
          collection: 'orders',
          where: { requestKey: { equals: requestKey } },
          limit: 1,
          overrideAccess: true,
          depth: 0,
          req,
        })
        if (existing.docs[0]) {
          const doc = existing.docs[0]
          return NextResponse.json({
            ok: true,
            orderId: doc.id,
            orderNumber: doc.orderNumber,
            publicToken: doc.publicToken,
            totalAmount: doc.totalAmount,
          })
        }
      }

      // Джерело правди для цін — виключно SQL-база Payload CMS!
      const orderItems: Array<{
        productSku: string
        title: string
        color?: string
        quantity: number
        unitPrice: number
      }> = []
      let totalCents = 0
      const variantQuantities = new Map<string, number>()
      const products = new Map<string, Product>()

      for (const raw of rawItems) {
        const itemObj = (raw ?? {}) as Record<string, unknown>
        const sku = typeof itemObj.productSku === 'string'
          ? itemObj.productSku.trim()
          : typeof itemObj.productId === 'string'
            ? itemObj.productId.trim()
            : ''
        const quantity = Number(itemObj.quantity)
        const color = typeof itemObj.color === 'string' ? itemObj.color.trim() : undefined

        if (!sku || !Number.isInteger(quantity) || quantity < 1 || quantity > 5000) {
          return NextResponse.json(
            { ok: false, error: 'Некоректна позиція або кількість у кошику.' },
            { status: 400 },
          )
        }

        let product = products.get(sku)
        if (!product) {
          const found = await payload.find({
            collection: 'products',
            where: { sku: { equals: sku } },
            limit: 1,
            depth: 0,
            overrideAccess: true,
            req,
          })
          product = found.docs[0]
          if (product) products.set(sku, product)
        }

        if (!product) {
          return NextResponse.json(
            { ok: false, error: `Товар з артикулом "${sku}" не знайдено в каталозі.` },
            { status: 400 },
          )
        }

        const variantSku = typeof itemObj.variantSku === 'string' ? itemObj.variantSku.trim() : undefined
        const option = resolvePurchase(getPurchaseOptions(product), variantSku, color)
        const stockKey = JSON.stringify([sku, option?.variantSku])
        const requested = (variantQuantities.get(stockKey) ?? 0) + quantity
        if (!option || !option.available || (option.stock !== null && requested > option.stock)) {
          return NextResponse.json(
            { ok: false, error: `Перевірте варіант і доступну кількість товару «${product.title}».` },
            { status: 409 },
          )
        }

        const unitPrice = option.price
        if (itemObj.expectedUnitPrice !== undefined &&
          itemObj.expectedUnitPrice !== Math.round(unitPrice * 100) / 100) {
          return NextResponse.json({
            ok: false,
            error: `Ціна товару «${product.title}» змінилася. Додайте позицію в кошик знову.`,
          }, { status: 409 })
        }
        variantQuantities.set(stockKey, requested)
        totalCents += Math.round(unitPrice * 100) * quantity

        orderItems.push({
          productSku: option.sku,
          title: String(product.title),
          color: option.finish || undefined,
          quantity,
          unitPrice,
        })
      }

      const totalAmount = Math.round(totalCents) / 100
      const latest = await payload.find({
        collection: 'orders', limit: 1, sort: '-id', depth: 0,
        overrideAccess: true, req,
      })
      const nextNum = (latest.docs[0]?.id ?? 0) + 1
      const orderNumber = `№${String(nextNum).padStart(4, '0')}`
      const publicToken = crypto.randomBytes(16).toString('hex')
      const comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 1000) : ''

      const created = await payload.create({
        collection: 'orders',
        overrideAccess: true,
        req,
        context: { skipTelegramSync: true, stockReserved: true },
        data: {
          orderNumber,
          publicToken,
          requestKey: requestKey ?? undefined,
          status: 'new',
          customerLastName: lastName,
          customerFirstName: firstName,
          customerName: `${lastName} ${firstName}`,
          customerPhone: phone,
          deliveryType: deliveryType as 'branch' | 'postomat' | 'courier' | 'pickup',
          city,
          destination,
          paymentMethod: paymentMethod as 'iban' | 'cod',
          comment: comment || undefined,
          items: orderItems,
          totalAmount,
        },
      })

      // Товари без варіантів із веденим залишком: кольори одного артикулу списуються з одного запасу.
      for (const [sku, product] of Array.from(products)) {
        if (product.variants?.length || typeof product.stock !== 'number') continue
        await payload.update({
          collection: 'products',
          id: product.id,
          overrideAccess: true,
          req,
          data: { stock: product.stock - (variantQuantities.get(JSON.stringify([sku, undefined])) ?? 0) },
        })
      }

      for (const [sku, product] of Array.from(products)) {
        const variants = product.variants
        if (!variants?.some((variant) => variantQuantities.has(JSON.stringify([sku, variant.sku])))) continue
        await payload.update({
          collection: 'products',
          id: product.id,
          overrideAccess: true,
          req,
          data: {
            variants: variants.map((variant) => ({
              ...variant,
              stock: variant.stock - (variantQuantities.get(JSON.stringify([sku, variant.sku])) ?? 0),
            })),
          },
        })
      }

      createdOrderId = created.id
      return NextResponse.json({
        ok: true,
        orderId: created.id,
        orderNumber: created.orderNumber,
        publicToken: created.publicToken,
        totalAmount: created.totalAmount,
      })
    })
    if (createdOrderId !== undefined) {
      void syncOrderWithTelegram(createdOrderId).catch(() => {})
    }
    return response
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Помилка під час збереження замовлення.'
    const isClientError = message.includes('формат') || message.includes('+380')
    if (isClientError) return NextResponse.json({ ok: false, error: message }, { status: 400 })
    if (isDatabaseBusy(err)) {
      return NextResponse.json({ ok: false, error: 'Повторіть підтвердження замовлення за мить.' }, { status: 503 })
    }
    console.error('Checkout failed', err)
    return NextResponse.json({ ok: false, error: 'Помилка під час збереження замовлення.' }, { status: 500 })
  }
}
