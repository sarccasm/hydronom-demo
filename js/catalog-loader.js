import { ORDER_API_BASE_URL, EXCEL_CATALOG_URL, CSV_CATALOG_URL, COLOR_SWATCHES } from './config.js';
import { state, setProducts, findProduct, saveState, formatPrice } from './state.js';

function parseCsvTable(rawText) {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) return [];

  const firstLineEnd = cleaned.indexOf('\n');
  const headerSample = firstLineEnd === -1 ? cleaned : cleaned.slice(0, firstLineEnd);
  const countChar = (str, ch) => {
    let inQ = false;
    let cnt = 0;
    for (let i = 0; i < str.length; i++) {
      if (str[i] === '"') inQ = !inQ;
      else if (!inQ && str[i] === ch) cnt++;
    }
    return cnt;
  };
  const delimiter = countChar(headerSample, ';') >= countChar(headerSample, ',') ? ';' : ',';

  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && cleaned[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((v) => v !== '')) rows.push(row);
  return rows;
}

function mapTableRowsToProducts(rows) {
  if (!rows || rows.length < 2) return [];

  const headers = rows[0].map((h) => String(h || '').toLowerCase().trim().replace(/\s+/g, '_'));
  const colIdx = (aliases, partialMatchers = []) => {
    const exact = headers.findIndex((h) => aliases.includes(h));
    if (exact !== -1) return exact;
    return headers.findIndex((h) => partialMatchers.some((sub) => h.includes(sub)));
  };

  const idxSku = colIdx(['артикул', 'sku', 'код', 'код_товару', 'id', 'арт', 'vendor_code'], ['артикул', 'код_товар']);
  const idxName = colIdx(['назва', 'назва_позиції', 'name', 'title', 'товар', 'найменування'], ['назв', 'наймен']);
  const idxCat = colIdx(['категорія', 'назва_групи', 'група', 'розділ', 'category', 'group'], ['категор', 'груп']);
  const idxBrand = colIdx(['бренд', 'виробник', 'марка', 'торгова_марка', 'brand', 'manufacturer', 'vendor'], ['бренд', 'виробник']);
  const idxPrice = colIdx(['ціна', 'роздрібна_ціна', 'ціна_роздрібна', 'вартість', 'price'], ['цін', 'варт', 'price']);
  const idxStock = colIdx(['в_наявності', 'наявність', 'залишок', 'кількість', 'статус', 'in_stock', 'stock', 'available'], ['наявн', 'залиш', 'кільк']);
  const idxMat = colIdx(['матеріал', 'material'], ['матеріал']);
  const idxMount = colIdx(['монтаж', 'mount', 'тип_монтажу'], ['монтаж']);
  const idxWar = colIdx(['гарантія', 'warranty'], ['гарант']);
  const idxCol = colIdx(['кольори', 'колір', 'покриття', 'colors', 'color'], ['колір', 'кольор', 'покрит']);
  const idxImg = colIdx(['фото', 'посилання_зображення', 'зображення', 'картинка', 'image_url', 'image', 'img', 'photo', 'picture'], ['фото', 'зображ', 'image']);
  const idxDesc = colIdx(['опис', 'короткий_опис', 'примітка', 'description'], ['опис']);

  if (idxName === -1 || idxPrice === -1) return [];

  const parseFlexiblePrice = (raw) => {
    if (typeof raw === 'number' && Number.isFinite(raw)) return Math.round(raw);
    let s = String(raw || '0').replace(/[^\d.,]/g, '');
    if (s.includes(',') && s.includes('.')) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
      else s = s.replace(/,/g, '');
    } else if (s.includes(',')) {
      s = s.replace(',', '.');
    }
    return Math.round(Number(s) || 0);
  };

  const stripHtml = (str) => String(str || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

  const parsed = [];
  rows.slice(1).forEach((r, idx) => {
    const name = stripHtml(r[idxName] || '');
    if (!name) return;

    const sku = String(idxSku !== -1 && r[idxSku] ? r[idxSku] : `HD-${1000 + idx}`).trim();
    const rawPrice = parseFlexiblePrice(r[idxPrice]);
    const stockCell = idxStock !== -1 && r[idxStock] !== undefined && r[idxStock] !== '' ? String(r[idxStock]) : 'Так';
    const stockRaw = stockCell.trim().toLowerCase();
    const inStock = !['ні', 'no', '0', '0.0', '0,0', '-', 'false', 'під замовлення', 'немає', 'відсутній'].includes(stockRaw);

    const colorNames = String(idxCol !== -1 && r[idxCol] ? r[idxCol] : 'Білий')
      .split(/\||,|\//)
      .map((s) => s.trim())
      .filter(Boolean);

    const colors = (colorNames.length ? colorNames : ['Білий']).map((cName) => {
      if (!COLOR_SWATCHES[cName]) COLOR_SWATCHES[cName] = '#D6D8D5';
      return { name: cName, hex: COLOR_SWATCHES[cName] };
    });

    const firstImg =
      idxImg !== -1 && r[idxImg]
        ? String(r[idxImg]).split(/\s*[,|;]\s*/)[0].trim()
        : './assets/faucet-chrome.jpg';

    parsed.push({
      id: sku,
      sku,
      name,
      category: String(idxCat !== -1 && r[idxCat] ? r[idxCat] : 'Каталог').trim(),
      brand: String(idxBrand !== -1 && r[idxBrand] ? r[idxBrand] : 'Hydronom').trim(),
      price: rawPrice,
      popular: 1000 - idx,
      inStock,
      material: String(idxMat !== -1 && r[idxMat] ? r[idxMat] : 'Уточнюйте').trim(),
      mount: String(idxMount !== -1 && r[idxMount] ? r[idxMount] : 'Стандартний').trim(),
      warranty: String(idxWar !== -1 && r[idxWar] ? r[idxWar] : 'Офіційна').trim(),
      image: firstImg || './assets/faucet-chrome.jpg',
      colors,
      description: idxDesc !== -1 ? stripHtml(r[idxDesc]) : '',
    });
  });

  return parsed;
}

async function tryLoadExcel(url) {
  if (!url || typeof window.XLSX === 'undefined') return null;
  const res = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return null;
  const buffer = await res.arrayBuffer();
  const workbook = window.XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return null;
  const sheet = workbook.Sheets[firstSheetName];
  const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  const products = mapTableRowsToProducts(rows);
  return products.length > 0 ? products : null;
}

async function tryLoadCsv(url) {
  if (!url) return null;
  const res = await fetch(`${url}?v=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return null;
  const buffer = await res.arrayBuffer();
  let text = '';
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder('windows-1251').decode(buffer);
  }
  const rows = parseCsvTable(text);
  const products = mapTableRowsToProducts(rows);
  return products.length > 0 ? products : null;
}

async function tryLoadApiProducts(baseUrl) {
  if (!baseUrl) return null;
  const endpoint = `${baseUrl.replace(/\/$/, '')}/api/products`;
  const res = await fetch(endpoint, { cache: 'no-store' });
  if (!res.ok) return null;
  const json = await res.json();
  if (!json || !json.ok || !Array.isArray(json.products) || json.products.length === 0) {
    return null;
  }

  return json.products.map((item, idx) => {
    const colorNames = String(item.colors || 'Білий')
      .split(/\||,|\//)
      .map((s) => s.trim())
      .filter(Boolean);

    const colors = (colorNames.length ? colorNames : ['Білий']).map((cName) => {
      if (!COLOR_SWATCHES[cName]) COLOR_SWATCHES[cName] = '#D6D8D5';
      return { name: cName, hex: COLOR_SWATCHES[cName] };
    });

    const firstImg = item.image_url
      ? String(item.image_url).split(/\s*[,|;]\s*/)[0].trim()
      : './assets/faucet-chrome.jpg';

    return {
      id: String(item.id),
      sku: String(item.id),
      name: String(item.title),
      category: String(item.category || 'Каталог').trim(),
      brand: String(item.brand || 'Hydronom').trim(),
      price: Number(item.price) || 0,
      popular: 1000 - idx,
      inStock: Boolean(item.inStock ?? item.in_stock),
      material: String(item.material || 'Уточнюйте').trim(),
      mount: String(item.mount || 'Стандартний').trim(),
      warranty: String(item.warranty || 'Офіційна').trim(),
      image: firstImg || './assets/faucet-chrome.jpg',
      colors,
      description: String(item.description || '').trim(),
    };
  });
}

export async function loadCatalogData() {
  let loadedProducts = null;

  // 0. Пріоритет бекенду: GET /api/products (якщо підключено ORDER_API_BASE_URL)
  if (ORDER_API_BASE_URL) {
    try {
      loadedProducts = await tryLoadApiProducts(ORDER_API_BASE_URL);
    } catch {}
  }

  // 1. Пріоритет на статичному хостингу: пряме читання Excel-файлу (.xlsx / .xls)
  if (!loadedProducts) {
    try {
      loadedProducts = await tryLoadExcel(EXCEL_CATALOG_URL);
    } catch {}
  }

  // 2. Резерв: читання CSV-файлу (.csv)
  if (!loadedProducts) {
    try {
      loadedProducts = await tryLoadCsv(CSV_CATALOG_URL);
    } catch {}
  }

  if (loadedProducts && loadedProducts.length > 0) {
    setProducts(loadedProducts);
    const maxFound = Math.max(...loadedProducts.map((p) => p.price), 40000);
    const ceiling = Math.ceil(maxFound / 1000) * 1000;
    state.priceCeiling = ceiling;
    state.maxPrice = ceiling;

    const slider = document.getElementById('filter-price');
    if (slider) {
      slider.max = String(ceiling);
      slider.value = String(ceiling);
    }
    const label = document.getElementById('price-max-label');
    if (label) {
      label.textContent = `до ${formatPrice(ceiling)}`;
    }

    state.cart = state.cart.filter((item) => Boolean(findProduct(item.id)));
    saveState();
  }
}
