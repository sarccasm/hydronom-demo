import type { Payload } from 'payload'

const MIN_PASSWORD_LENGTH = 12

/**
 * Створює першого власника з OWNER_EMAIL і OWNER_PASSWORD, якщо в базі ще немає жодного користувача.
 * Тоді екран «Create first user» не відкривається, і його не може заповнити сторонній.
 */
export async function ensureOwnerFromEnv(payload: Payload): Promise<void> {
  const existing = await payload.count({ collection: 'users', overrideAccess: true })
  if (existing.totalDocs > 0) return

  const email = process.env.OWNER_EMAIL?.trim() ?? ''
  const password = process.env.OWNER_PASSWORD ?? ''
  if (!email || password.length < MIN_PASSWORD_LENGTH) {
    payload.logger.warn(
      `У базі немає користувачів. Задайте OWNER_EMAIL і OWNER_PASSWORD (пароль щонайменше ${MIN_PASSWORD_LENGTH} символів), ` +
        'інакше першим адміністратором може стати будь-хто, хто знайде адресу адмінки.',
    )
    return
  }

  await payload.create({
    collection: 'users',
    overrideAccess: true,
    data: { email, password, name: 'Власник', role: 'owner' },
  })
  payload.logger.info('Створено власника з OWNER_EMAIL.')
}
