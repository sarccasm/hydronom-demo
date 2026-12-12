import type { CollectionConfig } from 'payload'
import { slugifyUa } from '../lib/slugify'

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: {
    singular: 'Категорія',
    plural: 'Категорії сантехніки',
  },
  admin: {
    useAsTitle: 'title',
    group: 'Каталог магазину',
    defaultColumns: ['title', 'slug', 'sortOrder'],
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
      label: 'Назва категорії',
      type: 'text',
      required: true,
      unique: true,
    },
    {
      name: 'slug',
      label: 'URL-слаг (для SEO: /c/...)',
      type: 'text',
      required: true,
      unique: true,
      index: true,
    },
    {
      name: 'description',
      label: 'Короткий SEO-опис категорії',
      type: 'textarea',
    },
    {
      name: 'imageUrl',
      label: 'Шлях до обкладинки категорії (або виберіть із Медіатеки)',
      type: 'text',
      defaultValue: '/assets/faucet-chrome.jpg',
    },
    {
      name: 'sortOrder',
      label: 'Порядок сортування',
      type: 'number',
      defaultValue: 100,
    },
  ],
}
