import { NextResponse } from 'next/server'
import { getClientIp, SlidingWindowLimiter } from '@/lib/rate-limit'
import { TtlCache } from '@/lib/ttl-cache'

const ENDPOINT = 'https://api.novaposhta.ua/v2.0/json/'
const CITY_REF = /^[a-f0-9-]{36}$/i

// Підказки міст і відділень відкриті для всіх, тому без ліміту їх можна використати,
// щоб навантажити сервер і вичерпати ліміт Нової пошти. Ліміт на IP діє за TRUST_PROXY=true,
// загальний ліміт діє завжди.
const PER_IP_PER_MINUTE = 60
const GLOBAL_PER_MINUTE = 600

const g = globalThis as unknown as {
  __hydronomNpLimiters?: { byIp: SlidingWindowLimiter; global: SlidingWindowLimiter }
  __hydronomNpCache?: TtlCache<unknown>
}
const limiters = (g.__hydronomNpLimiters ??= {
  byIp: new SlidingWindowLimiter(PER_IP_PER_MINUTE, 60_000),
  global: new SlidingWindowLimiter(GLOBAL_PER_MINUTE, 60_000),
})
const lookupCache = (g.__hydronomNpCache ??= new TtlCache<unknown>(60_000, 500))

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const kind = params.get('kind')
  const query = (params.get('q') ?? '').trim()
  const city = params.get('city') ?? ''

  if (query.length > 80 || (kind === 'city' ? query.length < 2 : kind !== 'warehouse' || !CITY_REF.test(city))) {
    return NextResponse.json({ error: 'Некоректні параметри пошуку.' }, { status: 400 })
  }

  const ip = getClientIp(request.headers)
  const retryAfterMs = Math.max(
    ip !== 'unknown' ? limiters.byIp.retryAfterMs(ip) : 0,
    limiters.global.retryAfterMs('all'),
  )
  if (retryAfterMs > 0) {
    return NextResponse.json(
      { error: 'Забагато запитів. Спробуйте за хвилину.' },
      { status: 429, headers: { 'Retry-After': String(Math.ceil(retryAfterMs / 1000)) } },
    )
  }
  if (ip !== 'unknown') limiters.byIp.record(ip)
  limiters.global.record('all')

  const cacheKey = `${kind}|${city}|${query.toLocaleLowerCase('uk')}`
  const cachedResult = lookupCache.get(cacheKey)
  if (cachedResult !== undefined) return NextResponse.json(cachedResult)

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

    const payload = kind === 'city' ? result.data[0]?.Addresses ?? [] : result.data
    lookupCache.set(cacheKey, payload)
    return NextResponse.json(payload)
  } catch {
    return NextResponse.json({ error: 'Підказки Нової пошти тимчасово недоступні.' }, { status: 502 })
  }
}
