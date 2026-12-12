import type { CollectionConfig } from 'payload'
import { slugifyUa } from '../lib/slugify'

export const Brands: CollectionConfig = {
  slug: 'brands',
  labels: {
    singular: 'Бренд',
    plural: 'Бренди виробників',
  },
  admin: {
    useAsTitle: 'title',
    group: 'Каталог магазину',
    defaultColumns: ['title', 'country', 'slug'],
  },
  access: {
    read: () => true,
    create: ({ req }) => Boolean(req.user),
    update: ({ req }) => Boolean(req.user),
    delete: ({ req }) => req.user?.role === 'owner',
  },
  hooks: {
    beforeValidate: [
      ({ data }) => {
        if (data && data.title && !data.slug) {
          data.slug = slugifyUa(String(data.title))
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'title',
      label: 'Назва бренду',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'slug',
      label: 'URL-слаг бренду',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'country',
      label: 'Країна бренду',
      type: 'text',
    },
  ],
}
