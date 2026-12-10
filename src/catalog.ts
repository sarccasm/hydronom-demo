import { readFileSync, statSync } from 'node:fs';

export interface CatalogProduct {
  id: string;
  title: string;
  price: number;
  inStock: boolean;
  /** Синонім inStock у snake_case для зручності клієнтів */
  in_stock: boolean;
  [extraKey: string]: string | number | boolean | undefined;
}

export interface ResolvedOrderItem {
  productId: string;
  title: string;
  quantity: number;
  price: number;
}

export interface ResolvedCartResult {
  items: ResolvedOrderItem[];
  totalAmount: number;
}

export class CatalogValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CatalogValidationError';
  }
}

const HEADER_ALIASES: Record<string, string> = {
  id: 'id',
  sku: 'id',
  артикул: 'id',
  код: 'id',
  код_товару: 'id',

  title: 'title',
  name: 'title',
  назва: 'title',
  назва_позиції: 'title',
  найменування: 'title',

  price: 'price',
  ціна: 'price',
  роздрібна_ціна: 'price',
  ціна_роздрібна: 'price',
  вартість: 'price',

  in_stock: 'in_stock',
  instock: 'in_stock',
  в_наявності: 'in_stock',
  наявність: 'in_stock',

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
  посилання_зображення: 'image_url',

  description: 'description',
  опис: 'description',
  короткий_опис: 'description',
};

const RESERVED_KEYS = new Set(['id', 'title', 'price', 'in_stock', 'inStock']);

function detectDelimiter(text: string): ',' | ';' {
  let inQuotes = false;
  let commas = 0;
  let semicolons = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (inQuotes && text[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (!inQuotes && (ch === '\n' || ch === '\r')) {
      break;
    }
    if (!inQuotes) {
      if (ch === ',') commas++;
      else if (ch === ';') semicolons++;
    }
  }

  return semicolons > commas ? ';' : ',';
}

export function parseCsvRows(rawContent: string): string[][] {
  const cleaned = rawContent.replace(/^\uFEFF/, '');
  if (!cleaned.trim()) {
    return [];
  }

  const delimiter = detectDelimiter(cleaned);
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;
  let cellWasQuoted = false;

  const pushCell = (): void => {
    currentRow.push(cellWasQuoted ? currentCell.trim() : currentCell.trim());
    currentCell = '';
    cellWasQuoted = false;
  };

  const pushRowIfNotEmpty = (): void => {
    if (currentRow.some((cell) => cell !== '')) {
      rows.push(currentRow);
    }
    currentRow = [];
  };

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];

    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          currentCell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"' && currentCell.trim() === '') {
      inQuotes = true;
      cellWasQuoted = true;
      currentCell = '';
    } else if (ch === delimiter) {
      pushCell();
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && cleaned[i + 1] === '\n') {
        i++;
      }
      pushCell();
      pushRowIfNotEmpty();
    } else {
      currentCell += ch;
    }
  }

  if (inQuotes) {
    throw new Error('Unclosed quote in CSV content');
  }

  if (currentCell !== '' || currentRow.length > 0) {
    pushCell();
    pushRowIfNotEmpty();
  }

  return rows;
}

export function parseInStockValue(raw: string): boolean {
  const normalized = raw.trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'так';
}

function parseStrictPrice(raw: string, rowNumber: number): number {
  const cleaned = raw.trim().replace(/\s+/g, '').replace(',', '.');
  if (!cleaned) {
    throw new Error(`Missing price at CSV row ${rowNumber}`);
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`Invalid price "${raw}" at CSV row ${rowNumber}`);
  }
  return Math.round(num * 100) / 100;
}

export function parseCatalogCsv(rawContent: string): CatalogProduct[] {
  const rows = parseCsvRows(rawContent);
  if (rows.length === 0) {
    throw new Error('CSV file is empty');
  }

  const rawHeaders = rows[0];
  const canonicalHeaders = rawHeaders.map((header) => {
    const normalized = header.trim().toLowerCase().replace(/\s+/g, '_');
    return HEADER_ALIASES[normalized] ?? normalized;
  });

  const idxId = canonicalHeaders.indexOf('id');
  const idxTitle = canonicalHeaders.indexOf('title');
  const idxPrice = canonicalHeaders.indexOf('price');
  const idxInStock = canonicalHeaders.indexOf('in_stock');

  if (idxId === -1 || idxTitle === -1 || idxPrice === -1 || idxInStock === -1) {
    throw new Error(
      'CSV header must contain required columns: id, title, price, in_stock (or their Ukrainian equivalents)',
    );
  }

  const products: CatalogProduct[] = [];
  const seenIds = new Set<string>();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const rowNumber = r + 1;

    const id = (row[idxId] ?? '').trim();
    const title = (row[idxTitle] ?? '').trim();
    const priceRaw = row[idxPrice] ?? '';
    const inStockRaw = row[idxInStock] ?? '';

    if (!id) {
      throw new Error(`Empty product id at CSV row ${rowNumber}`);
    }
    if (!title) {
      throw new Error(`Empty product title for "${id}" at CSV row ${rowNumber}`);
    }
    if (seenIds.has(id)) {
      throw new Error(`Duplicate product id "${id}" at CSV row ${rowNumber}`);
    }
    seenIds.add(id);

    const price = parseStrictPrice(priceRaw, rowNumber);
    const inStock = parseInStockValue(inStockRaw);

    const product: CatalogProduct = {
      id,
      title,
      price,
      inStock,
      in_stock: inStock,
    };

    for (let c = 0; c < canonicalHeaders.length; c++) {
      const key = canonicalHeaders[c];
      if (!key || RESERVED_KEYS.has(key)) continue;
      const val = (row[c] ?? '').trim();
      product[key] = val;
    }

    products.push(product);
  }

  return products;
}

export interface ProductCatalog {
  getProducts(): CatalogProduct[];
  getProductById(productId: string): CatalogProduct | undefined;
  resolveOrderItems(items: ReadonlyArray<{ productId: string; quantity: number }>): ResolvedCartResult;
}

export function createProductCatalog(csvPath: string): ProductCatalog {
  let cachedMtimeMs = -1;
  let cachedList: CatalogProduct[] = [];
  let cachedMap = new Map<string, CatalogProduct>();
  let initialized = false;

  const reloadIfNeeded = (): void => {
    try {
      const stat = statSync(csvPath);
      if (initialized && stat.mtimeMs === cachedMtimeMs) {
        return;
      }

      const content = readFileSync(csvPath, 'utf8');
      const parsed = parseCatalogCsv(content);
      const nextMap = new Map<string, CatalogProduct>();
      for (const item of parsed) {
        nextMap.set(item.id, item);
      }

      cachedList = parsed;
      cachedMap = nextMap;
      cachedMtimeMs = stat.mtimeMs;
      initialized = true;
    } catch (err) {
      if (!initialized) {
        throw err;
      }
      const errorObj = err instanceof Error ? err : new Error(String(err));
      console.error(
        JSON.stringify({
          level: 'error',
          module: 'catalog',
          message: 'Failed to reload updated CSV; keeping previous valid catalog cache',
          csvPath,
          errorName: errorObj.name,
          reason: errorObj.message,
        }),
      );
    }
  };

  // Initial synchronous validation & load on startup
  reloadIfNeeded();

  return {
    getProducts(): CatalogProduct[] {
      reloadIfNeeded();
      return cachedList.map((item) => ({ ...item }));
    },

    getProductById(productId: string): CatalogProduct | undefined {
      reloadIfNeeded();
      const found = cachedMap.get(productId);
      return found ? { ...found } : undefined;
    },

    resolveOrderItems(items: ReadonlyArray<{ productId: string; quantity: number }>): ResolvedCartResult {
      reloadIfNeeded();

      if (!Array.isArray(items) || items.length === 0) {
        throw new CatalogValidationError('Кошик замовлення порожній.');
      }

      // Merge duplicate productId lines if sent multiple times so stock/totals are clean
      const aggregated = new Map<string, number>();
      for (const rawItem of items) {
        const id = rawItem.productId.trim();
        aggregated.set(id, (aggregated.get(id) ?? 0) + rawItem.quantity);
      }

      const resolved: ResolvedOrderItem[] = [];
      let totalCents = 0;

      for (const [productId, quantity] of aggregated.entries()) {
        const product = cachedMap.get(productId);
        if (!product) {
          throw new CatalogValidationError(`Товар з кодом "${productId}" не знайдено в каталозі.`);
        }
        if (!product.inStock) {
          throw new CatalogValidationError(`Товар "${product.title}" (${product.id}) наразі немає в наявності.`);
        }

        const lineCents = Math.round(product.price * 100) * quantity;
        totalCents += lineCents;

        resolved.push({
          productId: product.id,
          title: product.title,
          quantity,
          price: product.price,
        });
      }

      return {
        items: resolved,
        totalAmount: Math.round(totalCents) / 100,
      };
    },
  };
}
