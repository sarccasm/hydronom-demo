import crypto from 'node:crypto'
import { APIError, type CollectionConfig } from 'payload'
import { releaseOrderStock } from '../lib/order-stock'
import { syncOrderWithTelegram } from '../lib/telegram-sync'

export const Orders: CollectionConfig = {
  slug: 'orders',
  labels: {
    singular: 'Замовлення',
    plural: 'Замовлення клієнтів (CRM)',
  },
  admin: {
    useAsTitle: 'orderNumber',
    group: 'CRM та продажі',
    defaultColumns: [
      'orderNumber',
      'status',
      'customerName',
      'customerPhone',
      'totalAmount',
      'paymentMethod',
      'createdAt',
    ],
    listSearchableFields: ['orderNumber', 'customerPhone', 'customerLastName', 'customerFirstName', 'ttn'],
  },
  access: {
    // Читати список усіх замовлень можуть тільки авторизовані менеджери/власник в /admin
    read: ({ req }) => Boolean(req.user),
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => req.user?.role === 'owner',
  },
  hooks: {
    beforeValidate: [
      ({ data, operation }) => {
        if (!data) return data
        if (operation === 'create') {
          if (!data.publicToken) {
            data.publicToken = crypto.randomBytes(16).toString('hex')
          }
          if (!data.orderNumber) {
            data.orderNumber = `HD-${Date.now().toString().slice(-6)}`
          }
        }
        if (data.customerLastName || data.customerFirstName) {
          data.customerName =
            `${data.customerLastName ?? ''} ${data.customerFirstName ?? ''}`.trim()
        }
        return data
      },
    ],
    beforeChange: [
      ({ data, operation, originalDoc }) => {
        // Товар скасованого замовлення вже повернуто на склад — «воскресити» замовлення не можна
        if (
          operation === 'update' &&
          originalDoc?.status === 'cancelled' &&
          originalDoc?.stockReleased &&
          data?.status &&
          data.status !== 'cancelled'
        ) {
          throw new APIError(
            'Скасоване замовлення не можна відновити: товар уже повернуто на склад. Створіть нове замовлення.',
            400,
            null,
            true,
          )
        }
        return data
      },
    ],
    afterChange: [
      async ({ doc, previousDoc, operation, req, context }) => {
        if (context?.skipStockRelease) return doc
        const becameCancelled =
          operation === 'update' && doc.status === 'cancelled' && previousDoc?.status !== 'cancelled'
        if (!becameCancelled || doc.stockReleased) return doc

        await releaseOrderStock(req.payload, doc.items, req)
        await req.payload.update({
          collection: 'orders',
          id: doc.id,
          overrideAccess: true,
          req,
          context: { skipTelegramSync: true, skipStockRelease: true },
          data: { stockReleased: true },
        })
        return { ...doc, stockReleased: true }
      },
      async ({ doc, previousDoc, operation, context }) => {
        if (context?.skipTelegramSync) return doc

        // Якщо замовлення щойно створене або менеджер змінив статус / ТТН прямо в адмінці /admin — синхронізуємо з Telegram
        const statusChanged = previousDoc && previousDoc.status !== doc.status
        const ttnChanged = previousDoc && previousDoc.ttn !== doc.ttn
        if (operation === 'create' || statusChanged || ttnChanged) {
          void syncOrderWithTelegram(doc.id).catch(() => {})
        }
        return doc
      },
    ],
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'orderNumber',
          label: 'Номер замовлення',
          type: 'text',
          required: true,
          unique: true,
          index: true,
          admin: { width: '30%' },
        },
        {
          name: 'status',
          label: 'Статус замовлення',
          type: 'select',
          required: true,
          defaultValue: 'new',
          index: true,
          admin: { width: '35%' },
          options: [
            { label: '🟡 Нове', value: 'new' },
            { label: '💳 Оплату отримано (IBAN)', value: 'paid' },
            { label: '🟡 Прийнято в роботу', value: 'accepted' },
            { label: '📦 Відправлено / ТТН', value: 'shipped' },
            { label: '✅ Виконано', value: 'completed' },
            { label: '❌ Скасовано', value: 'cancelled' },
          ],
        },
        {
          name: 'ttn',
          label: 'Номер ТТН Нової Пошти',
          type: 'text',
          admin: {
            width: '35%',
            placeholder: '20450000000000',
          },
        },
      ],
    },
    {
      name: 'publicToken',
      label: 'Захищений токен сторінки статусу клієнта (/order/...)',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        readOnly: true,
      },
    },
    {
      name: 'requestKey',
      label: 'Ключ ідемпотентності запиту',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'customerLastName',
          label: 'Прізвище клієнта',
          type: 'text',
          required: true,
          admin: { width: '33%' },
        },
        {
          name: 'customerFirstName',
          label: "Ім'я клієнта",
          type: 'text',
          required: true,
          admin: { width: '33%' },
        },
        {
          name: 'customerPhone',
          label: 'Телефон (+380...)',
          type: 'text',
          required: true,
          index: true,
          admin: { width: '34%' },
        },
      ],
    },
    {
      name: 'customerName',
      label: 'Клієнт (ПІБ)',
      type: 'text',
      admin: {
        hidden: true,
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'deliveryType',
          label: 'Спосіб отримання',
          type: 'select',
          required: true,
          defaultValue: 'branch',
          admin: { width: '30%' },
          options: [
            { label: 'Нова Пошта — У відділення', value: 'branch' },
            { label: 'Нова Пошта — У поштомат', value: 'postomat' },
            { label: "Нова Пошта — Кур'єром", value: 'courier' },
            { label: 'Самовивіз із шоуруму (вул. Шухевича, 7)', value: 'pickup' },
          ],
        },
        {
          name: 'city',
          label: 'Місто / Населений пункт',
          type: 'text',
          required: true,
          admin: { width: '30%' },
        },
        {
          name: 'destination',
          label: 'Відділення / Поштомат / Адреса',
          type: 'text',
          required: true,
          admin: { width: '40%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'paymentMethod',
          label: 'Спосіб оплати',
          type: 'select',
          required: true,
          defaultValue: 'iban',
          admin: { width: '50%' },
          options: [
            { label: 'Оплата за реквізитами ФОП (IBAN)', value: 'iban' },
            { label: 'Післяплата (накладений платіж)', value: 'cod' },
          ],
        },
        {
          name: 'totalAmount',
          label: 'Загальна сума замовлення (₴)',
          type: 'number',
          required: true,
          min: 0,
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'comment',
      label: 'Коментар клієнта / Нотатки менеджера',
      type: 'textarea',
    },
    {
      name: 'items',
      label: 'Позиції замовлення (фіксований знімок цін на момент покупки)',
      type: 'array',
      required: true,
      minRows: 1,
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'productSku',
              label: 'Артикул',
              type: 'text',
              required: true,
              admin: { width: '20%' },
            },
            {
              name: 'title',
              label: 'Назва товару',
              type: 'text',
              required: true,
              admin: { width: '40%' },
            },
            {
              name: 'color',
              label: 'Колір',
              type: 'text',
              admin: { width: '15%' },
            },
            {
              name: 'quantity',
              label: 'К-сть',
              type: 'number',
              required: true,
              min: 1,
              admin: { width: '10%' },
            },
            {
              name: 'unitPrice',
              label: 'Ціна за од. (₴)',
              type: 'number',
              required: true,
              min: 0,
              admin: { width: '15%' },
            },
          ],
        },
      ],
    },
    {
      name: 'stockReleased',
      label: 'Товар повернуто на склад після скасування',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'telegramChatId',
      label: 'Telegram Chat ID',
      type: 'text',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'telegramMessageId',
      label: 'Telegram Message ID',
      type: 'number',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'deliveryAttempts',
      label: 'Спроб доставки в Telegram',
      type: 'number',
      defaultValue: 0,
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'nextDeliveryAt',
      label: 'Наступний повтор відправки (timestamp)',
      type: 'number',
      defaultValue: 0,
      admin: { position: 'sidebar', readOnly: true },
    },
  ],
}
