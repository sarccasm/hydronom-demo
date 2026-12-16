import configPromise from '@payload-config'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { getPayload } from 'payload'
import { readSheet } from 'read-excel-file/node'
import { importProductsFromCsvText } from '@/lib/csv-importer'
import { rowsToCsv } from '@/lib/excel'

export async function POST(request: Request) {
  try {
    const payload = await getPayload({ config: configPromise })
    const reqHeaders = await headers()
    const { user } = await payload.auth({ headers: reqHeaders })

    if (!user || user.role !== 'owner') {
      return NextResponse.json(
        { ok: false, error: 'Необхідна авторизація в адмін-панелі /admin.' },
        { status: 401 },
      )
    }

    const formData = await request.formData()
    const file = formData.get('file')
    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: 'Оберіть файл Excel (.xlsx) або CSV.' },
        { status: 400 },
      )
    }

    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json(
        { ok: false, error: 'Файл завеликий. Максимальний розмір прайсу 5 МБ.' },
        { status: 413 },
      )
    }

    const buffer = await file.arrayBuffer()
    let csvText = ''
    if (file.name.toLowerCase().endsWith('.xlsx')) {
      csvText = rowsToCsv(await readSheet(Buffer.from(buffer)))
    } else {
      try {
        csvText = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
      } catch {
        csvText = new TextDecoder('windows-1251').decode(buffer)
      }
    }

    const report = await importProductsFromCsvText(payload, csvText)
    return NextResponse.json({ ok: true, report })
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Не вдалося імпортувати файл.',
      },
      { status: 400 },
    )
  }
}
