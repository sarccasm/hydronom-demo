const MIN_SECRET_LENGTH = 32
const DEV_FALLBACK_SECRET = 'hydronom-local-dev-secret-not-for-production'
const KNOWN_PLACEHOLDERS = new Set([
  'replace-with-strong-random-secret-key-32-chars',
  'hydronom-fallback-dev-secret-change-in-prod',
  DEV_FALLBACK_SECRET,
])

type Env = Record<string, string | undefined>

export class InsecureConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'InsecureConfigError'
  }
}

function isProductionRuntime(env: Env): boolean {
  return env.NODE_ENV === 'production' && env.NEXT_PHASE !== 'phase-production-build'
}

/**
 * Секрет Payload для підпису сесій.
 * У продакшені без надійного PAYLOAD_SECRET сервер не стартує, щоб ніхто не міг
 * підробити вхід в адмінку секретом, видимим у публічному репозиторії.
 * Під час `next build` і в розробці дозволено локальний секрет.
 */
export function resolvePayloadSecret(env: Env = process.env): string {
  const secret = (env.PAYLOAD_SECRET ?? '').trim()
  const isStrong = secret.length >= MIN_SECRET_LENGTH && !KNOWN_PLACEHOLDERS.has(secret)

  if (isStrong) return secret

  if (isProductionRuntime(env)) {
    throw new InsecureConfigError(
      `PAYLOAD_SECRET не задано або він ненадійний. Згенеруйте випадковий рядок (щонайменше ${MIN_SECRET_LENGTH} символи), напр. "openssl rand -hex 32", і додайте в .env.`,
    )
  }
  return secret || DEV_FALLBACK_SECRET
}

/**
 * Чи ставити сесійній cookie прапорець Secure (лише HTTPS).
 * PAYLOAD_COOKIE_SECURE=true/false має пріоритет; інакше — Secure, якщо сайт працює на https://.
 */
export function shouldUseSecureCookies(env: Env = process.env): boolean {
  const override = (env.PAYLOAD_COOKIE_SECURE ?? '').trim().toLowerCase()
  if (override === 'true') return true
  if (override === 'false') return false
  const siteUrl = (env.NEXT_PUBLIC_SITE_URL ?? env.PAYLOAD_PUBLIC_SERVER_URL ?? '').trim().toLowerCase()
  return siteUrl.startsWith('https://')
}
