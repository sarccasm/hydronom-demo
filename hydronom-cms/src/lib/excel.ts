/**
 * Прайс в Excel: читання .xlsx перетворюється на той самий CSV, який уже вміє імпортер,
 * а експорт віддає всі колонки, щоб файл можна було відредагувати й завантажити назад без втрат.
 */
export type Cell = string | number | boolean | Date | null | undefined

/** Таблиця Excel → CSV з «;»; кожна клітинка в лапках, тому розділювачі в тексті безпечні. */
export function rowsToCsv(rows: readonly (readonly Cell[])[]): string {
  return rows
    .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(';'))
    .join('\n')
}

export interface ExportProduct {
  sku: string
  title: string
  price: number
  oldPrice?: number | null
  stock?: number | null
  inStock?: boolean | null
  category: string
  brand: string
  material?: string | null
  mount?: string | null
  warranty?: string | null
  colors?: Array<{ name: string }> | null
  imageUrl?: string | null
  description?: string | null
  specifications?: Array<{ key: string; value: string }> | null
}

export const EXPORT_HEADERS = [
  'Артикул', 'Назва', 'Ціна', 'Стара ціна', 'Залишок', 'Наявність', 'Категорія', 'Бренд',
  'Матеріал', 'Монтаж', 'Гарантія', 'Кольори', 'Фото', 'Опис',
]

/** Рядки для файлу: фіксовані колонки, далі по колонці на кожну технічну характеристику. */
export function buildExportRows(products: readonly ExportProduct[]): Array<Array<string | number | null>> {
  const specKeys = Array.from(
    new Set(products.flatMap((product) => (product.specifications ?? []).map((spec) => spec.key))),
  )
  const rows = products.map((product) => {
    const specs = new Map((product.specifications ?? []).map((spec) => [spec.key, spec.value]))
    return [
      product.sku,
      product.title,
      product.price,
      product.oldPrice ?? null,
      product.stock ?? null,
      product.inStock ? 'так' : 'ні',
      product.category,
      product.brand,
      product.material ?? '',
      product.mount ?? '',
      product.warranty ?? '',
      (product.colors ?? []).map((color) => color.name).join(' | '),
      product.imageUrl ?? '',
      product.description ?? '',
      ...specKeys.map((key) => specs.get(key) ?? ''),
    ]
  })
  return [[...EXPORT_HEADERS, ...specKeys], ...rows]
}
