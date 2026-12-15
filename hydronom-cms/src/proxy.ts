import { NextResponse, type NextRequest } from 'next/server'

/** Скільки записів анонімний відвідувач може отримати за один запит до публічного API. */
const MAX_PUBLIC_LIMIT = 100

/**
 * Публічний REST-API Payload віддає каталог усім, але без обмежень один запит із limit=100000
 * або pagination=false вантажить усю базу. Для запитів без входу розмір вибірки обмежується.
 * Такі запити перенаправляються на ту саму адресу з обмеженим розміром вибірки.
 * Власник, що увійшов (cookie або заголовок Authorization), працює без обмежень.
 * Тут немає стану в пам'яті: Next не гарантує, що він спільний між запитами.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has('payload-token') || request.headers.has('authorization')) {
    return NextResponse.next()
  }

  const url = request.nextUrl.clone()
  let changed = false

  if (url.searchParams.has('pagination')) {
    url.searchParams.delete('pagination')
    changed = true
  }
  if (url.searchParams.has('limit')) {
    const limit = Number(url.searchParams.get('limit'))
    // limit=0 у Payload означає «без ліміту», тому його теж обмежуємо.
    if (!Number.isFinite(limit) || limit < 1 || limit > MAX_PUBLIC_LIMIT) {
      url.searchParams.set('limit', String(MAX_PUBLIC_LIMIT))
      changed = true
    }
  }

  // Редірект, а не перепис адреси: Payload читає початкову адресу запиту.
  return changed ? NextResponse.redirect(url, 307) : NextResponse.next()
}

export const config = {
  matcher: '/api/:path*',
}
