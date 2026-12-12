import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { InsecureConfigError, resolvePayloadSecret, shouldUseSecureCookies } from '../src/lib/security-config.ts'

const strong = 'a'.repeat(64)

describe('resolvePayloadSecret', () => {
  it('у продакшені вимагає надійний секрет', () => {
    assert.throws(() => resolvePayloadSecret({ NODE_ENV: 'production' }), InsecureConfigError)
    assert.throws(() => resolvePayloadSecret({ NODE_ENV: 'production', PAYLOAD_SECRET: 'short' }), InsecureConfigError)
    assert.throws(
      () => resolvePayloadSecret({ NODE_ENV: 'production', PAYLOAD_SECRET: 'hydronom-fallback-dev-secret-change-in-prod' }),
      InsecureConfigError,
    )
    assert.equal(resolvePayloadSecret({ NODE_ENV: 'production', PAYLOAD_SECRET: strong }), strong)
  })

  it('дозволяє збірку і локальну розробку без секрету', () => {
    assert.ok(resolvePayloadSecret({ NODE_ENV: 'production', NEXT_PHASE: 'phase-production-build' }))
    assert.ok(resolvePayloadSecret({ NODE_ENV: 'development' }))
  })
})

describe('shouldUseSecureCookies', () => {
  it('вмикає Secure для https і поважає явне налаштування', () => {
    assert.equal(shouldUseSecureCookies({ NEXT_PUBLIC_SITE_URL: 'https://hydronom.shop' }), true)
    assert.equal(shouldUseSecureCookies({ NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' }), false)
    assert.equal(shouldUseSecureCookies({ NEXT_PUBLIC_SITE_URL: 'http://x', PAYLOAD_COOKIE_SECURE: 'true' }), true)
    assert.equal(shouldUseSecureCookies({ NEXT_PUBLIC_SITE_URL: 'https://x', PAYLOAD_COOKIE_SECURE: 'false' }), false)
  })
})
