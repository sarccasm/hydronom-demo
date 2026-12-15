import path from 'node:path'
import type { CollectionConfig } from 'payload'
import { isOwner } from '../lib/access'
import { invalidateCatalogHook } from '../lib/catalog-cache'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: {
    singular: 'Зображення / Файл',
    plural: 'Медіатека (Фото товарів)',
  },
  admin: {
    group: 'Каталог магазину',
    useAsTitle: 'alt',
  },
  hooks: {
    afterChange: [invalidateCatalogHook],
    afterDelete: [invalidateCatalogHook],
  },
  access: {
    read: () => true,
    create: isOwner,
    update: isOwner,
    delete: isOwner,
  },
  upload: {
    staticDir: path.resolve(process.cwd(), 'media'),
    // Без SVG: у ньому може бути скрипт, який виконається на вашому домені.
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'],
    formatOptions: {
      format: 'webp',
      options: { quality: 86 },
    },
    imageSizes: [
      {
        name: 'card',
        width: 640,
        height: 640,
        fit: 'inside',
        formatOptions: { format: 'webp', options: { quality: 84 } },
      },
      {
        name: 'detail',
        width: 1200,
        height: 1200,
        fit: 'inside',
        formatOptions: { format: 'webp', options: { quality: 88 } },
      },
    ],
  },
  fields: [
    {
      name: 'alt',
      label: 'Опис зображення (Alt для SEO)',
      type: 'text',
      required: true,
    },
  ],
}
