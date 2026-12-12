import path from 'node:path'
import type { CollectionConfig } from 'payload'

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
  access: {
    read: () => true,
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => Boolean(req.user),
  },
  upload: {
    staticDir: path.resolve(process.cwd(), 'media'),
    mimeTypes: ['image/*'],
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
