import type { CollectionConfig } from 'payload'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: 'Користувач',
    plural: 'Користувачі (Адміни / Менеджери)',
  },
  auth: true,
  admin: {
    useAsTitle: 'email',
    group: 'Налаштування та доступ',
    defaultColumns: ['email', 'name', 'role', 'createdAt'],
  },
  access: {
    read: ({ req }) => Boolean(req.user),
    create: ({ req }) => req.user?.role === 'owner',
    update: ({ req, id }) => req.user?.role === 'owner' || req.user?.id === id,
    delete: ({ req }) => req.user?.role === 'owner',
  },
  fields: [
    {
      name: 'name',
      label: "Ім'я менеджера",
      type: 'text',
      required: true,
      defaultValue: 'Адміністратор Hydronom',
    },
    {
      name: 'role',
      label: 'Роль у системі',
      type: 'select',
      required: true,
      defaultValue: 'owner',
      options: [
        { label: 'Власник (повний доступ)', value: 'owner' },
        { label: 'Менеджер замовлень та каталогу', value: 'manager' },
      ],
    },
  ],
}
