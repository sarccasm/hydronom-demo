import type { CollectionConfig } from 'payload'
import { isOwner } from '../lib/access'
import { invalidateCatalogHook } from '../lib/catalog-cache'
import { faucetMountLabels } from '../lib/product-options'
import { slugifyUa } from '../lib/slugify'

export const Products: CollectionConfig = {
  slug: 'products',
  labels: {
    singular: 'Товар',
    plural: 'Товари каталогу',
  },
  admin: {
    useAsTitle: 'title',
    group: 'Каталог магазину',
    defaultColumns: ['sku', 'title', 'price', 'stock', 'inStock', 'category', 'brand'],
    listSearchableFields: ['sku', 'title', 'description'],
  },
  access: {
    read: () => true,
    create: isOwner,
    update: isOwner,
    delete: isOwner,
  },
  hooks: {
    afterChange: [invalidateCatalogHook],
    afterDelete: [invalidateCatalogHook],
    beforeChange: [
      // Якщо кількість ведеться, «В наявності» випливає з неї: нуль штук — товар недоступний.
      ({ data, originalDoc }) => {
        const stock = data.stock !== undefined ? data.stock : originalDoc?.stock
        if (typeof stock === 'number') data.inStock = stock > 0
        return data
      },
    ],
    beforeValidate: [
      ({ data }) => {
        if (data && data.title && !data.slug) {
          const skuSuffix = data.sku ? `-${String(data.sku)}` : ''
          data.slug = slugifyUa(`${String(data.title)}${skuSuffix}`)
        }
        return data
      },
    ],
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'sku',
          label: 'Артикул (SKU)',
          type: 'text',
          required: true,
          unique: true,
          index: true,
          admin: { width: '30%' },
        },
        {
          name: 'title',
          label: 'Назва товару',
          type: 'text',
          required: true,
          admin: { width: '70%' },
        },
      ],
    },
    {
      name: 'slug',
      label: 'SEO URL-слаг (/product/...)',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      type: 'row',
      fields: [
        {
          name: 'price',
          label: 'Ціна (₴)',
          type: 'number',
          required: true,
          min: 0,
          admin: { width: '33%' },
        },
        {
          name: 'oldPrice',
          label: 'Стара ціна до знижки (₴, опціонально)',
          type: 'number',
          min: 0,
          admin: { width: '33%' },
        },
        {
          name: 'inStock',
          label: 'В наявності',
          type: 'checkbox',
          defaultValue: true,
          index: true,
          admin: { width: '34%' },
        },
      ],
    },
    {
      name: 'stock',
      label: 'Залишок (шт.)',
      type: 'number',
      min: 0,
      admin: {
        description: 'Списується автоматично після замовлення. Порожньо — кількість не враховується. Для товарів із варіантами залишок задається у варіантах.',
      },
      validate: (value: unknown) => value === null || value === undefined
        || (typeof value === 'number' && Number.isInteger(value) && value >= 0)
        || 'Введіть цілий невід’ємний залишок.',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'category',
          label: 'Категорія',
          type: 'relationship',
          relationTo: 'categories',
          required: true,
          index: true,
          admin: { width: '50%' },
        },
        {
          name: 'brand',
          label: 'Бренд виробника',
          type: 'relationship',
          relationTo: 'brands',
          required: true,
          index: true,
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'uploadedImage',
      label: 'Завантажене фото товару (авто-WebP через Медіатеку)',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'imageUrl',
      label: 'Або пряме посилання / шлях до фото (з CSV/Excel імпорту)',
      type: 'text',
      defaultValue: '/assets/faucet-chrome.jpg',
    },
    {
      name: 'description',
      label: 'Опис товару',
      type: 'textarea',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'material',
          label: 'Матеріал',
          type: 'text',
          index: true,
          admin: { width: '33%' },
        },
        {
          name: 'mount',
          label: 'Тип монтажу',
          type: 'text',
          admin: { width: '33%' },
        },
        {
          name: 'warranty',
          label: 'Гарантія',
          type: 'text',
          admin: { width: '34%' },
        },
      ],
    },
    {
      name: 'faucetMount',
      label: 'Змішувачі · Тип монтажу',
      type: 'select',
      options: Object.entries(faucetMountLabels).map(([value, label]) => ({ label, value })),
    },
    {
      name: 'variants',
      label: 'Варіанти товару',
      type: 'array',
      validate: (rows) => {
        if (!rows) return true
        const skus = rows.map((row) => String((row as { sku?: unknown }).sku ?? '').trim().toUpperCase())
        return new Set(skus).size === skus.length || 'Артикули варіантів товару мають бути унікальні.'
      },
      fields: [
        { name: 'sku', label: 'Артикул варіанта', type: 'text', required: true,
          hooks: { beforeValidate: [({ value }) => typeof value === 'string' ? value.trim() : value] } },
        { name: 'finish', label: 'Покриття', type: 'text', required: true },
        { name: 'price', label: 'Ціна (₴)', type: 'number', required: true, min: 0 },
        {
          name: 'stock', label: 'Залишок (шт.)', type: 'number', required: true, min: 0,
          validate: (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value >= 0)
            || 'Введіть цілий невід’ємний залишок.',
        },
      ],
    },
    {
      name: 'colors',
      label: 'Доступні кольори / покриття',
      type: 'array',
      labels: {
        singular: 'Колір',
        plural: 'Кольори',
      },
      fields: [
        {
          name: 'name',
          label: 'Назва покриття (напр. Хром, Чорний матовий)',
          type: 'text',
          required: true,
        },
      ],
    },
    {
      name: 'specifications',
      label: 'Додаткові технічні характеристики (для фільтрів та порівняння)',
      type: 'array',
      labels: {
        singular: 'Характеристика',
        plural: 'Характеристики',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'key',
              label: 'Назва параметра (напр. Висота виливу)',
              type: 'text',
              required: true,
              admin: { width: '50%' },
            },
            {
              name: 'value',
              label: 'Значення (напр. 190 мм)',
              type: 'text',
              required: true,
              admin: { width: '50%' },
            },
          ],
        },
      ],
    },
    {
      name: 'relatedProducts',
      label: 'Рекомендовані доповнення',
      admin: { description: 'У кошику покупець побачить доступні доповнення з цього списку.' },
      type: 'relationship',
      relationTo: 'products',
      hasMany: true,
    },
  ],
}
