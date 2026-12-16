export interface ParsedCsvProductRow {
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

  price: 'price',
  ціна: 'price',
  роздрібна_ціна: 'price',
  вартість: 'price',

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
}

const KNOWN_MAPPED_KEYS = new Set([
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

export function parseCsvProducts(rawCsvText: string): ParsedCsvProductRow[] {
  const rows = parseCsvMatrix(rawCsvText)
  if (rows.length < 2) {
    throw new Error('CSV-файл порожній або не містить рядків із товарами')
  }

  const originalHeaders = rows[0].map((h) => h.trim())
  const mappedHeaders = originalHeaders.map((h) => {
    const norm = h.toLowerCase().replace(/\s+/g, '_')
    return HEADER_ALIASES[norm] ?? norm
  })

  const idxSku = mappedHeaders.indexOf('sku')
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

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r]
    const sku = (row[idxSku] ?? '').trim()
    const title = (row[idxTitle] ?? '').trim()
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
    const category = (idxCategory !== -1 && row[idxCategory] ? row[idxCategory] : 'Каталог').trim()
    const brand = (idxBrand !== -1 && row[idxBrand] ? row[idxBrand] : 'Hydronom').trim()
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
