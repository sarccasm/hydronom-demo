import { NextResponse } from 'next/server'

const ENDPOINT = 'https://api.novaposhta.ua/v2.0/json/'
const CITY_REF = /^[a-f0-9-]{36}$/i

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const kind = params.get('kind')
  const query = (params.get('q') ?? '').trim()
  const city = params.get('city') ?? ''

  if (query.length > 80 || (kind === 'city' ? query.length < 2 : kind !== 'warehouse' || !CITY_REF.test(city))) {
    return NextResponse.json({ error: 'Некоректні параметри пошуку.' }, { status: 400 })
  }

  try {
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        apiKey: process.env.NOVA_POSHTA_API_KEY ?? '',
        modelName: 'Address',
        calledMethod: kind === 'city' ? 'searchSettlements' : 'getWarehouses',
        methodProperties: kind === 'city'
          ? { CityName: query, Limit: '12', Page: '1' }
          : { CityRef: city, FindByString: query, Limit: '60', Page: '1' },
      }),
      signal: AbortSignal.timeout(5000),
    })
    const result = await response.json()
    if (!response.ok || !result.success || !Array.isArray(result.data)) {
      throw new Error('Nova Poshta lookup failed')
    }

    return NextResponse.json(kind === 'city' ? result.data[0]?.Addresses ?? [] : result.data)
  } catch {
    return NextResponse.json({ error: 'Підказки Нової пошти тимчасово недоступні.' }, { status: 502 })
  }
}
