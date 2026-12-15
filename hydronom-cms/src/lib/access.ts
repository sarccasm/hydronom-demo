import type { Access } from 'payload'

/**
 * Доступ лише для власника. Адмінка і будь-які зміни каталогу, замовлень і медіа
 * дозволені тільки ролі owner; менеджери (роль manager) не мають доступу.
 */
export const isOwner: Access = ({ req }) => req.user?.role === 'owner'
