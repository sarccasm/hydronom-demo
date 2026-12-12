import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { resolveUserRole, UserRoleError } from '../src/lib/user-roles.ts'

const base = { requestedRole: undefined, previousRole: null, isFirstUser: false, otherOwners: 1 } as const

describe('resolveUserRole', () => {
  it('перший користувач стає власником', () => {
    assert.equal(resolveUserRole({ ...base, operation: 'create', actorRole: null, requestedRole: 'manager', isFirstUser: true }), 'owner')
  })

  it('нові користувачі за замовчуванням менеджери', () => {
    assert.equal(resolveUserRole({ ...base, operation: 'create', actorRole: 'owner' }), 'manager')
    assert.equal(resolveUserRole({ ...base, operation: 'create', actorRole: 'owner', requestedRole: 'owner' }), 'owner')
  })

  it('менеджер не може зробити себе власником', () => {
    assert.equal(
      resolveUserRole({ ...base, operation: 'update', actorRole: 'manager', previousRole: 'manager', requestedRole: 'owner' }),
      'manager',
    )
  })

  it('власник може змінювати ролі', () => {
    assert.equal(
      resolveUserRole({ ...base, operation: 'update', actorRole: 'owner', previousRole: 'manager', requestedRole: 'owner' }),
      'owner',
    )
  })

  it('не можна прибрати останнього власника', () => {
    assert.throws(
      () => resolveUserRole({ ...base, operation: 'update', actorRole: 'owner', previousRole: 'owner', requestedRole: 'manager', otherOwners: 0 }),
      UserRoleError,
    )
    assert.equal(
      resolveUserRole({ ...base, operation: 'update', actorRole: 'owner', previousRole: 'owner', requestedRole: 'manager', otherOwners: 1 }),
      'manager',
    )
  })

  it('відхиляє невідомі ролі', () => {
    assert.throws(
      () => resolveUserRole({ ...base, operation: 'update', actorRole: 'owner', previousRole: 'manager', requestedRole: 'admin' }),
      UserRoleError,
    )
  })
})
