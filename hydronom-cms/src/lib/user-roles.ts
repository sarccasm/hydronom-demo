export type UserRole = 'owner' | 'manager'

export class UserRoleError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UserRoleError'
  }
}

export function isUserRole(value: unknown): value is UserRole {
  return value === 'owner' || value === 'manager'
}

export interface RoleChangeInput {
  operation: 'create' | 'update'
  /** Роль того, хто виконує дію; null — системний виклик без користувача (скрипти, seed). */
  actorRole: UserRole | null
  requestedRole: unknown
  previousRole: UserRole | null
  /** Чи це перший користувач у базі (реєстрація першого адміністратора). */
  isFirstUser: boolean
  /** Скільки інших власників (крім запису, що змінюється) вже є в базі. */
  otherOwners: number
}

/**
 * Визначає роль, яку можна зберегти. Правила:
 * - перший користувач завжди стає власником;
 * - нові користувачі за замовчуванням — менеджери;
 * - змінювати роль може лише власник; спроба менеджера тихо ігнорується (роль лишається попередньою);
 * - не можна прибрати роль власника в останнього власника.
 */
export function resolveUserRole(input: RoleChangeInput): UserRole {
  const { operation, actorRole, requestedRole, previousRole, isFirstUser, otherOwners } = input

  if (operation === 'create') {
    if (isFirstUser) return 'owner'
    if (actorRole === 'manager') return 'manager'
    return isUserRole(requestedRole) ? requestedRole : 'manager'
  }

  const current: UserRole = previousRole ?? 'manager'
  if (requestedRole === undefined) return current
  if (!isUserRole(requestedRole)) {
    throw new UserRoleError('Невідома роль користувача.')
  }
  if (actorRole === 'manager') return current
  if (current === 'owner' && requestedRole !== 'owner' && otherOwners === 0) {
    throw new UserRoleError('Не можна зняти роль власника з останнього власника.')
  }
  return requestedRole
}
