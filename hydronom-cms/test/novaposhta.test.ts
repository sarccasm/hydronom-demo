import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildNpBody, parseNpResult } from '../src/lib/novaposhta.ts'

describe('запити до Нової пошти', () => {
  it('формує запит пошуку міста й відділень', () => {
    const city = buildNpBody('city', 'Чернів', '')
    assert.equal(city.calledMethod, 'searchSettlements')
    assert.deepEqual(city.methodProperties, { CityName: 'Чернів', Limit: '12', Page: '1' })
    assert.equal(city.apiKey, '')
    const warehouse = buildNpBody('warehouse', '5', 'abc', 'KEY')
    assert.equal(warehouse.calledMethod, 'getWarehouses')
    assert.deepEqual(warehouse.methodProperties, { CityRef: 'abc', FindByString: '5', Limit: '60', Page: '1' })
    assert.equal(warehouse.apiKey, 'KEY')
    const postomat = buildNpBody('warehouse', '', 'abc', '', true)
    assert.equal((postomat.methodProperties as Record<string, string>).TypeOfWarehouseRef, 'f9316480-5f2d-425d-bc2c-ac7cd29decf0')
    assert.equal('TypeOfWarehouseRef' in (warehouse.methodProperties as object), false)
  })

  it('розбирає відповіді й відхиляє некоректні', () => {
    const cities = [{ Present: 'м. Чернівці', DeliveryCity: 'x', Warehouses: 5 }]
    assert.deepEqual(parseNpResult('city', { success: true, data: [{ Addresses: cities }] }), cities)
    assert.deepEqual(parseNpResult('city', { success: true, data: [] }), [])
    assert.deepEqual(parseNpResult('warehouse', { success: true, data: [{ Ref: '1' }] }), [{ Ref: '1' }])
    assert.equal(parseNpResult('city', { success: false, data: [] }), null)
    assert.equal(parseNpResult('warehouse', null), null)
    assert.equal(parseNpResult('warehouse', { success: true, data: 'oops' }), null)
  })
})
