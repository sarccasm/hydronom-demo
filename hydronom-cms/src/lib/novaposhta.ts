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

async function lookup<T>(params: URLSearchParams, signal: AbortSignal): Promise<T[]> {
  const response = await fetch('/api/novaposhta?' + params, { signal })
  if (!response.ok) throw new Error('Підказки Нової пошти недоступні.')
  return response.json() as Promise<T[]>
}

export function searchNpSettlements(cityName: string, signal: AbortSignal) {
  return lookup<NpSettlementOption>(new URLSearchParams({ kind: 'city', q: cityName }), signal)
}

export async function fetchNpWarehouses(
  city: string,
  query: string,
  type: 'branch' | 'postomat',
  signal: AbortSignal,
) {
  const list = await lookup<NpWarehouseOption>(
    new URLSearchParams({ kind: 'warehouse', city, q: query }),
    signal,
  )
  return list.filter((warehouse) => {
    const isPostomat = warehouse.CategoryOfWarehouse === 'Postomat' || /поштомат/i.test(warehouse.Description)
    return type === 'postomat' ? isPostomat : !isPostomat
  })
}
