export interface NpSettlementOption {
  Present: string
  DeliveryCity: string
  Warehouses: number
}

export interface NpWarehouseOption {
  Ref: string
  Description: string
  CategoryOfWarehouse?: string
}

export type NpKind = 'city' | 'warehouse'

export const NP_ENDPOINT = 'https://api.novaposhta.ua/v2.0/json/'

/** Тип пункту «Поштомат» у довіднику Нової пошти. */
export const NP_POSTOMAT_TYPE = 'f9316480-5f2d-425d-bc2c-ac7cd29decf0'

/** Тіло запиту до API Нової пошти. Методи пошуку міст і відділень працюють і без ключа. */
export function buildNpBody(kind: NpKind, query: string, city: string, apiKey = '', postomat = false) {
  return {
    apiKey,
    modelName: 'Address',
    calledMethod: kind === 'city' ? 'searchSettlements' : 'getWarehouses',
    methodProperties:
      kind === 'city'
        ? { CityName: query, Limit: '12', Page: '1' }
        : {
            CityRef: city,
            FindByString: query,
            Limit: '60',
            Page: '1',
            ...(postomat ? { TypeOfWarehouseRef: NP_POSTOMAT_TYPE } : {}),
          },
  }
}

/** Витягує список з відповіді API; повертає null, якщо відповідь некоректна. */
export function parseNpResult(kind: NpKind, result: unknown): unknown[] | null {
  const body = result as { success?: boolean; data?: unknown } | null
  if (!body?.success || !Array.isArray(body.data)) return null
  if (kind === 'warehouse') return body.data
  const first = body.data[0] as { Addresses?: unknown } | undefined
  return Array.isArray(first?.Addresses) ? first.Addresses : []
}

class LookupError extends Error {
  status: number

  constructor(message: string, status = 0) {
    super(message)
    this.status = status
  }
}

/** Демонстраційна версія на GitHub Pages не має сервера, тому ходить до Нової пошти напряму. */
const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === 'true'

async function viaServer<T>(kind: NpKind, query: string, city: string, postomat: boolean, signal: AbortSignal): Promise<T[]> {
  const params = new URLSearchParams({ kind, q: query })
  if (kind === 'warehouse') params.set('city', city)
  if (postomat) params.set('type', 'postomat')
  const response = await fetch('/api/novaposhta?' + params, { signal })
  if (!response.ok) throw new LookupError('Підказки Нової пошти недоступні.', response.status)
  return response.json() as Promise<T[]>
}

async function direct<T>(kind: NpKind, query: string, city: string, postomat: boolean, signal: AbortSignal): Promise<T[]> {
  const response = await fetch(NP_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildNpBody(kind, query, city, '', postomat)),
    signal,
  })
  const list = response.ok ? parseNpResult(kind, await response.json()) : null
  if (!list) throw new LookupError('Підказки Нової пошти недоступні.', response.status)
  return list as T[]
}

async function lookup<T>(kind: NpKind, query: string, city: string, postomat: boolean, signal: AbortSignal): Promise<T[]> {
  if (IS_DEMO) return direct<T>(kind, query, city, postomat, signal)
  try {
    return await viaServer<T>(kind, query, city, postomat, signal)
  } catch (error) {
    // Наш сервер перевантажений (429) або скасований запит: повторювати напряму не треба.
    if (signal.aborted || (error instanceof LookupError && error.status === 429)) throw error
    return direct<T>(kind, query, city, postomat, signal)
  }
}

export function searchNpSettlements(cityName: string, signal: AbortSignal) {
  return lookup<NpSettlementOption>('city', cityName, '', false, signal)
}

export async function fetchNpWarehouses(
  city: string,
  query: string,
  type: 'branch' | 'postomat',
  signal: AbortSignal,
) {
  const list = await lookup<NpWarehouseOption>('warehouse', query, city, type === 'postomat', signal)
  const items = list.filter((warehouse) => {
    const isPostomat = warehouse.CategoryOfWarehouse === 'Postomat' || /поштомат/i.test(warehouse.Description)
    return type === 'postomat' ? isPostomat : !isPostomat
  })
  // Скільки пунктів іншого типу знайшлося в цьому ж запиті (для підказки «є ще поштомати»).
  return { items, otherCount: list.length - items.length }
}
