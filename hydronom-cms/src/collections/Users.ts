import { APIError, type CollectionConfig } from 'payload'
import { shouldUseSecureCookies } from '../lib/security-config'
import { isUserRole, resolveUserRole, UserRoleError } from '../lib/user-roles'

const isOwner = ({ req }: { req: { user?: { role?: unknown } | null } }) => req.user?.role === 'owner'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: 'Користувач',
    plural: 'Користувачі (Адміни / Менеджери)',
  },
  auth: {
    // Після 5 невдалих спроб входу обліковий запис блокується на 15 хвилин.
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    cookies: {
      secure: shouldUseSecureCookies(),
      sameSite: 'Lax',
    },
  },
  admin: {
    useAsTitle: 'email',
    group: 'Налаштування та доступ',
    defaultColumns: ['email', 'name', 'role', 'createdAt'],
  },
  access: {
    admin: isOwner,
    read: ({ req }) => Boolean(req.user),
    create: ({ req }) => req.user?.role === 'owner',
    update: ({ req, id }) => req.user?.role === 'owner' || req.user?.id === id,
    delete: ({ req }) => req.user?.role === 'owner',
  },
  hooks: {
    beforeChange: [
      async ({ data, req, operation, originalDoc }) => {
        if (!data || (operation !== 'create' && operation !== 'update')) return data
        const actorRole = isUserRole(req.user?.role) ? req.user.role : null
        const previousRole = isUserRole(originalDoc?.role) ? originalDoc.role : null

        const totalUsers = operation === 'create'
          ? (await req.payload.count({ collection: 'users', overrideAccess: true, req })).totalDocs
          : 1
        const otherOwners = operation === 'update' && previousRole === 'owner'
          ? (await req.payload.count({
              collection: 'users',
              overrideAccess: true,
              req,
              where: { and: [{ role: { equals: 'owner' } }, { id: { not_equals: originalDoc?.id } }] },
            })).totalDocs
          : 1

        try {
          data.role = resolveUserRole({
            operation,
            actorRole,
            requestedRole: data.role,
            previousRole,
            isFirstUser: totalUsers === 0,
            otherOwners,
          })
        } catch (err) {
          if (err instanceof UserRoleError) throw new APIError(err.message, 400, null, true)
          throw err
        }
        return data
      },
    ],
    beforeDelete: [
      async ({ req, id }) => {
        const target = await req.payload.findByID({ collection: 'users', id, overrideAccess: true, req, depth: 0 })
        if (target?.role !== 'owner') return
        const otherOwners = await req.payload.count({
          collection: 'users',
          overrideAccess: true,
          req,
          where: { and: [{ role: { equals: 'owner' } }, { id: { not_equals: id } }] },
        })
        if (otherOwners.totalDocs === 0) {
          throw new APIError('Не можна видалити останнього власника.', 400, null, true)
        }
      },
    ],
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
      defaultValue: 'manager',
      access: {
        // Змінювати роль може лише власник; менеджер бачить її, але не може підвищити собі права
        update: isOwner,
      },
      options: [
        { label: 'Власник (повний доступ)', value: 'owner' },
        { label: 'Менеджер замовлень та каталогу', value: 'manager' },
      ],
    },
  ],
}
