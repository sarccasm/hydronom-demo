import { APIError, type CollectionConfig } from 'payload'
import { isOwner } from '../lib/access'
import { invalidateCatalogHook } from '../lib/catalog-cache'
import { slugifyUa } from '../lib/slugify'

const MAX_TREE_DEPTH = 8

export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: {
    singular: 'Категорія',
    plural: 'Категорії каталогу',
  },
  admin: {
    useAsTitle: 'title',
    group: 'Каталог магазину',
    defaultColumns: ['title', 'parent', 'slug', 'sortOrder'],
    description:
      'Розділи (Опалення, Сантехніка...) і підкатегорії. Щоб зробити підкатегорію, оберіть «Батьківську категорію».',
  },
  access: {
    read: () => true,
    create: isOwner,
    update: isOwner,
    delete: ({ req }) => req.user?.role === 'owner',
  },
  hooks: {
    afterChange: [invalidateCatalogHook],
    afterDelete: [invalidateCatalogHook],
    beforeValidate: [
      async ({ data, req, originalDoc }) => {
        if (data && data.title && !data.slug) {
          data.slug = slugifyUa(String(data.title))
        }
        // Категорія не може бути вкладеною сама в себе (прямо чи через ланцюжок батьків).
        const ownId = originalDoc?.id as number | string | undefined
        const rawParent: unknown = data?.parent
        let cursor = (rawParent && typeof rawParent === 'object'
          ? (rawParent as { id?: number | string }).id
          : rawParent) as number | string | null | undefined
        for (let depth = 0; cursor && depth < MAX_TREE_DEPTH; depth++) {
          if (ownId !== undefined && String(cursor) === String(ownId)) {
            throw new APIError('Категорія не може бути вкладеною сама в себе.', 400, null, true)
          }
          const parentDoc = await req.payload.findByID({
            collection: 'categories',
            id: cursor,
            depth: 0,
            overrideAccess: true,
            req,
          })
          const next: unknown = parentDoc?.parent
          cursor = (next && typeof next === 'object'
            ? (next as { id: number | string }).id
            : next) as number | string | null | undefined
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
      name: 'parent',
      label: 'Батьківська категорія',
      type: 'relationship',
      relationTo: 'categories',
      admin: {
        description: 'Порожньо — це розділ верхнього рівня.',
      },
      filterOptions: ({ id }) => (id ? { id: { not_equals: id } } : true),
    },
    {
      name: 'description',
      label: 'Короткий SEO-опис категорії',
      type: 'textarea',
    },
    {
      name: 'imageUrl',
      label: 'Шлях до обкладинки категорії (порожньо — береться фото першого товару)',
      type: 'text',
    },
    {
      name: 'sortOrder',
      label: 'Порядок сортування',
      type: 'number',
      defaultValue: 100,
    },
    {
      name: 'filterSpecs',
      label: 'Фільтри категорії (необов’язково)',
      type: 'array',
      admin: {
        description:
          'Назви характеристик товарів, за якими покупець фільтрує цю категорію, наприклад «Потужність». Порожньо: фільтри підбираються автоматично.',
      },
      fields: [
        {
          name: 'key',
          label: 'Назва характеристики',
          type: 'text',
          required: true,
        },
      ],
    },
  ],
}
