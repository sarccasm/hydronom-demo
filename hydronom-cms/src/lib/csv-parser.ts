/**
 * Поля, які файл справді передає для цього рядка.
 * Існуючий товар оновлюється тільки ними, а решту (фото, опис, колір…) імпорт не чіпає.
 */
export type ProvidedField =
  | 'oldPrice'
  | 'inStock'
  | 'stock'
  | 'category'
  | 'brand'
  | 'material'
  | 'mount'
  | 'warranty'
  | 'colors'
  | 'imageUrl'
  | 'description'
  | 'specs'

export interface ParseCsvOptions {
  /** Відомі бренди: якщо колонки «Бренд» немає, бренд шукається в кінці назви товару (так у звітах 1С). */
  knownBrands?: readonly string[]
}

export interface ParsedCsvProductRow {
  provided: ReadonlySet<ProvidedField>
  sku: string
  title: string
  price: number
  /** Стара ціна для акцій. undefined — колонки немає в файлі; null — колонка є, але порожня (акцію знято). */
  oldPrice?: number | null
  inStock: boolean
  /** Залишок у штуках. undefined — колонки немає або клітинка порожня: залишок товару не чіпаємо. */
  stock?: number
  category: string
  brand: string
  material: string
  mount: string
  warranty: string
  colors: string[]
  imageUrl: string
  description: string
  extraSpecs: Array<{ key: string; value: string }>
}

const HEADER_ALIASES: Record<string, string> = {
  id: 'sku',
  sku: 'sku',
  артикул: 'sku',
  код: 'sku',
  код_товару: 'sku',

  title: 'title',
  name: 'title',
  назва: 'title',
  назва_позиції: 'title',
  найменування: 'title',
  номенклатура: 'title',

  price: 'price',
  ціна: 'price',
  роздрібна_ціна: 'price',
  вартість: 'price',
  // Звіт 1С «Поточні залишки»
  'ціна_реаліз.': 'price',
  ціна_реаліз: 'price',
  ціна_реалізації: 'price',

  old_price: 'old_price',
  стара_ціна: 'old_price',
  ціна_до_знижки: 'old_price',

  in_stock: 'in_stock',
  instock: 'in_stock',
  в_наявності: 'in_stock',
  наявність: 'in_stock',

  stock: 'stock',
  залишок: 'stock',
  'залишок_(шт.)': 'stock',
  кількість: 'stock',
  quantity: 'stock',
  qty: 'stock',

  category: 'category',
  категорія: 'category',
  група: 'category',

  brand: 'brand',
  бренд: 'brand',
  виробник: 'brand',

  material: 'material',
  матеріал: 'material',

  mount: 'mount',
  монтаж: 'mount',
  тип_монтажу: 'mount',

  warranty: 'warranty',
  гарантія: 'warranty',

  colors: 'colors',
  кольори: 'colors',
  колір: 'colors',
  покриття: 'colors',

  image_url: 'image_url',
  image: 'image_url',
  фото: 'image_url',
  зображення: 'image_url',

  description: 'description',
  опис: 'description',

  // Одиниця виміру зі звіту 1С не потрібна на сайті: її не зберігаємо як характеристику
  'осн._од.вим': 'ignored',
  'осн._од.вим.': 'ignored',
  'одиниця_виміру': 'ignored',
}

const KNOWN_MAPPED_KEYS = new Set([
  'ignored',
  'sku',
  'title',
  'price',
  'old_price',
  'in_stock',
  'stock',
  'category',
  'brand',
  'material',
  'mount',
  'warranty',
  'colors',
  'image_url',
  'description',
])

/**
 * Шлях категорії в CSV: «Опалення > Котли». Розділювач — «>» або «»».
 * Один елемент означає категорію верхнього рівня.
 */
export function splitCategoryPath(raw: string): string[] {
  return raw.split(/\s*[>»]\s*/).map((part) => part.trim()).filter(Boolean)
}

function detectDelimiter(text: string): ',' | ';' {
  let inQuotes = false
  let commas = 0
  let semicolons = 0

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') i++
      else inQuotes = !inQuotes
      continue
    }
    if (!inQuotes && (ch === '\n' || ch === '\r')) break
    if (!inQuotes) {
      if (ch === ',') commas++
      else if (ch === ';') semicolons++
    }
  }

  return semicolons > commas ? ';' : ','
}

export function parseCsvMatrix(rawContent: string): string[][] {
  const cleaned = rawContent.replace(/^\uFEFF/, '')
  if (!cleaned.trim()) return []

  const delimiter = detectDelimiter(cleaned)
  const rows: string[][] = []
  let currentRow: string[] = []
  let currentCell = ''
  let inQuotes = false

  const pushCell = () => {
    currentRow.push(currentCell.trim())
    currentCell = ''
  }

  const pushRowIfNotEmpty = () => {
    if (currentRow.some((c) => c !== '')) {
      rows.push(currentRow)
    }
    currentRow = []
  }

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i]
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          currentCell += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        currentCell += ch
      }
      continue
    }

    if (ch === '"' && currentCell.trim() === '') {
      inQuotes = true
      currentCell = ''
    } else if (ch === delimiter) {
      pushCell()
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && cleaned[i + 1] === '\n') i++
      pushCell()
      pushRowIfNotEmpty()
    } else {
      currentCell += ch
    }
  }

  if (inQuotes) {
    throw new Error('Незакриті лапки у CSV-файлі')
  }

  if (currentCell !== '' || currentRow.length > 0) {
    pushCell()
    pushRowIfNotEmpty()
  }

  return rows
}

export function parseInStockFlag(raw: string): boolean {
  const norm = raw.trim().toLowerCase()
  if (!norm) return true
  return norm === 'true' || norm === '1' || norm === 'yes' || norm === 'так' || norm === '+'
}

function mapHeaders(headerRow: readonly string[]): string[] {
  return headerRow.map((h) => {
    const norm = h.trim().toLowerCase().replace(/\s+/g, '_')
    return HEADER_ALIASES[norm] ?? norm
  })
}

/** Скільки перших рядків переглядаємо в пошуках шапки: звіти 1С мають над нею назву й дату. */
const HEADER_SEARCH_ROWS = 20

function findHeaderRow(rows: readonly string[][]): number {
  const limit = Math.min(rows.length, HEADER_SEARCH_ROWS)
  for (let i = 0; i < limit; i++) {
    const mapped = mapHeaders(rows[i])
    if (mapped.includes('sku') && mapped.includes('title') && mapped.includes('price')) return i
  }
  return 0
}

/** «КАТЕГОРІЯ--ЗМІШУВАЧІ ДЛЯ КУХНІ» над шапкою звіту 1С → «Змішувачі для кухні». */
function findReportCategory(rows: readonly string[][], headerIndex: number): string | undefined {
  for (let i = 0; i < headerIndex; i++) {
    for (const cell of rows[i]) {
      const match = /^категорія\s*--\s*(.+?)\s*(?:--|$)/i.exec(cell.trim())
      if (!match) continue
      const lower = match[1].trim().toLowerCase()
      return lower.charAt(0).toUpperCase() + lower.slice(1)
    }
  }
  return undefined
}

/** Бренд у кінці назви: «Змішувач кухня EKO4A-01 Wezer» → «Wezer». Довші назви перевіряються першими. */
export function detectBrandInTitle(title: string, knownBrands: readonly string[]): string | undefined {
  const candidates = Array.from(new Set(knownBrands.map((b) => b.trim()).filter(Boolean)))
    .sort((a, b) => b.length - a.length)
  const lowerTitle = title.toLowerCase()
  for (const brand of candidates) {
    const lowerBrand = brand.toLowerCase()
    if (!lowerTitle.endsWith(lowerBrand)) continue
    const before = lowerTitle.charAt(lowerTitle.length - lowerBrand.length - 1)
    if (before === '' || /\s/.test(before)) return brand
  }
  return undefined
}

export function parseCsvProducts(rawCsvText: string, options: ParseCsvOptions = {}): ParsedCsvProductRow[] {
  const allRows = parseCsvMatrix(rawCsvText)
  if (allRows.length < 2) {
    throw new Error('CSV-файл порожній або не містить рядків із товарами')
  }

  const headerIndex = findHeaderRow(allRows)
  const reportCategory = findReportCategory(allRows, headerIndex)
  const rows = allRows.slice(headerIndex)
  if (rows.length < 2) {
    throw new Error('CSV-файл порожній або не містить рядків із товарами')
  }

  const originalHeaders = rows[0].map((h) => h.trim())
  const mappedHeaders = mapHeaders(rows[0])

  // У звіті 1С є і «Код», і «Артикул» (часто з текстом «у назві»): беремо колонку з найрізноманітнішими значеннями
  const skuColumns = mappedHeaders.flatMap((h, i) => (h === 'sku' ? [i] : []))
  let idxSku = skuColumns[0] ?? -1
  if (skuColumns.length > 1) {
    let bestDistinct = -1
    for (const col of skuColumns) {
      const distinct = new Set(rows.slice(1).map((r) => (r[col] ?? '').trim()).filter(Boolean)).size
      if (distinct > bestDistinct) {
        bestDistinct = distinct
        idxSku = col
      }
    }
  }
  const idxTitle = mappedHeaders.indexOf('title')
  const idxPrice = mappedHeaders.indexOf('price')
  const idxOldPrice = mappedHeaders.indexOf('old_price')
  const idxStock = mappedHeaders.indexOf('in_stock')
  const idxQuantity = mappedHeaders.indexOf('stock')
  const idxCategory = mappedHeaders.indexOf('category')
  const idxBrand = mappedHeaders.indexOf('brand')
  const idxMaterial = mappedHeaders.indexOf('material')
  const idxMount = mappedHeaders.indexOf('mount')
  const idxWarranty = mappedHeaders.indexOf('warranty')
  const idxColors = mappedHeaders.indexOf('colors')
  const idxImage = mappedHeaders.indexOf('image_url')
  const idxDesc = mappedHeaders.indexOf('description')

  if (idxSku === -1 || idxTitle === -1 || idxPrice === -1) {
    throw new Error(
      'CSV повинен містити обов’язкові колонки: id/Артикул, title/Назва та price/Ціна',
    )
  }

  const result: ParsedCsvProductRow[] = []
  const knownBrands = options.knownBrands ?? []

  // Які колонки є у файлі: існуючий товар оновлюється тільки ними
  const columnProvided = new Set<ProvidedField>()
  if (idxOldPrice !== -1) columnProvided.add('oldPrice')
  if (idxStock !== -1) columnProvided.add('inStock')
  if (idxQuantity !== -1) columnProvided.add('stock')
  if (idxCategory !== -1) columnProvided.add('category')
  if (idxBrand !== -1) columnProvided.add('brand')
  if (idxMaterial !== -1) columnProvided.add('material')
  if (idxMount !== -1) columnProvided.add('mount')
  if (idxWarranty !== -1) columnProvided.add('warranty')
  if (idxColors !== -1) columnProvided.add('colors')
  if (idxImage !== -1) columnProvided.add('imageUrl')
  if (idxDesc !== -1) columnProvided.add('description')
  const hasSpecColumns = mappedHeaders.some(
    (mapped, c) => mapped && !KNOWN_MAPPED_KEYS.has(mapped) && originalHeaders[c],
  )
  if (hasSpecColumns) columnProvided.add('specs')

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]
    const sku = (row[idxSku] ?? '').trim()
    const title = (row[idxTitle] ?? '').replace(/\s+/g, ' ').trim()
    if (!sku || !title) continue

    const rawPriceStr = (row[idxPrice] ?? '0').trim().replace(/\s+/g, '').replace(',', '.')
    const price = Math.round((Number(rawPriceStr) || 0) * 100) / 100
    if (price < 0) continue

    let oldPrice: number | null | undefined
    if (idxOldPrice !== -1) {
      const rawOld = (row[idxOldPrice] ?? '').trim().replace(/\s+/g, '').replace(',', '.')
      const parsedOld = Math.round((Number(rawOld) || 0) * 100) / 100
      oldPrice = parsedOld > price ? parsedOld : null
    }

    let stock: number | undefined
    const rawStock = idxQuantity !== -1 ? (row[idxQuantity] ?? '').replace(/\s+/g, '') : ''
    if (rawStock) {
      stock = Number(rawStock.replace(',', '.'))
      if (!Number.isInteger(stock) || stock < 0) {
        throw new Error(`Рядок ${r + 1}, артикул ${sku}: залишок має бути цілим числом від 0, а не «${rawStock}».`)
      }
    }

    const inStock = stock !== undefined ? stock > 0 : idxStock !== -1 ? parseInStockFlag(row[idxStock] ?? '') : true
    // Категорія зі звіту 1С (над шапкою) діє лише для нових товарів і не перезаписує вже розкладені
    const category = (idxCategory !== -1 && row[idxCategory] ? row[idxCategory] : reportCategory ?? 'Каталог').trim()
    const brandFromColumn = idxBrand !== -1 && row[idxBrand] ? row[idxBrand].trim() : ''
    const brandFromTitle = brandFromColumn ? undefined : detectBrandInTitle(title, knownBrands)
    const brand = brandFromColumn || brandFromTitle || 'Hydronom'
    const provided = new Set(columnProvided)
    if (brandFromTitle) provided.add('brand')
    const material = (idxMaterial !== -1 && row[idxMaterial] ? row[idxMaterial] : '').trim()
    const mount = (idxMount !== -1 && row[idxMount] ? row[idxMount] : '').trim()
    const warranty = (idxWarranty !== -1 && row[idxWarranty] ? row[idxWarranty] : '').trim()

    const rawColors = idxColors !== -1 && row[idxColors] ? row[idxColors] : 'Білий'
    const colors = rawColors
      .split(/\||,|\//)
      .map((c) => c.trim())
      .filter(Boolean)

    let imageUrl =
      idxImage !== -1 && row[idxImage]
        ? row[idxImage].split(/\s*[,|;]\s*/)[0].trim()
        : '/assets/faucet-chrome.jpg'
    if (imageUrl.startsWith('./assets/')) {
      imageUrl = imageUrl.replace('./assets/', '/assets/')
    }

    const description = (idxDesc !== -1 && row[idxDesc] ? row[idxDesc] : '').trim()

    // Будь-які додаткові колонки з прайсу постачальника автоматично зберігаються як динамічні характеристики товару!
    const extraSpecs: Array<{ key: string; value: string }> = []
    for (let c = 0; c < mappedHeaders.length; c++) {
      const mapped = mappedHeaders[c]
      if (!mapped || KNOWN_MAPPED_KEYS.has(mapped)) continue
      const val = (row[c] ?? '').trim()
      if (val && originalHeaders[c]) {
        extraSpecs.push({ key: originalHeaders[c], value: val })
      }
    }

    result.push({
      provided,
      sku,
      title,
      price,
      oldPrice,
      inStock,
      stock,
      category,
      brand,
      material,
      mount,
      warranty,
      colors: colors.length > 0 ? colors : ['Білий'],
      imageUrl: imageUrl || '/assets/faucet-chrome.jpg',
      description,
      extraSpecs,
    })
  }

  return result
}
