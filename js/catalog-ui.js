import { COLOR_SWATCHES } from './config.js';
import { state, getProducts, findProduct, formatPrice, escapeHtml } from './state.js';
import { addToCart, toggleFavorite, openCart } from './cart.js';

let pmProduct = null;
let pmColor = '';
let pmQty = 1;

export function updatePopularCategoryCounts() {
  const products = getProducts();
  const pluralModels = (n) => {
    if (n % 10 === 1 && n % 100 !== 11) return `${n} модель`;
    if ([2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100)) return `${n} моделі`;
    return `${n} моделей`;
  };
  document.querySelectorAll('[data-category-jump]').forEach((btn) => {
    const cat = btn.getAttribute('data-category-jump');
    const count = products.filter((p) => p.category === cat).length;
    const spans = btn.querySelectorAll('span');
    if (spans.length >= 2) spans[spans.length - 1].textContent = pluralModels(count);
  });
}

function buildFilters() {
  const products = getProducts();
  const categories = ['Усі', ...new Set(products.map((p) => p.category))];
  const brands = [...new Set(products.map((p) => p.brand))];
  const colors = Object.keys(COLOR_SWATCHES);
  const materials = [...new Set(products.map((p) => p.material))];

  const catWrap = document.getElementById('filter-categories');
  catWrap.innerHTML = categories
    .map(
      (cat) => `
    <button type="button" data-filter-cat="${escapeHtml(cat)}" class="w-full text-left px-2.5 py-1.5 rounded-[4px] transition-colors flex items-center justify-between ${
        state.category === cat ? 'bg-[#7F9083]/15 text-[#292E2B] font-medium' : 'text-[#737B75] hover:text-[#292E2B]'
      }">
      <span>${escapeHtml(cat)}</span>
      ${state.category === cat ? '<span class="w-1.5 h-1.5 rounded-full bg-[#7F9083]"></span>' : ''}
    </button>`
    )
    .join('');

  const brandWrap = document.getElementById('filter-brands');
  brandWrap.innerHTML = brands
    .map(
      (brand) => `
    <label class="flex items-center gap-2.5 cursor-pointer text-[#737B75] hover:text-[#292E2B]">
      <input type="checkbox" data-filter-brand="${escapeHtml(brand)}" ${state.brands.has(brand) ? 'checked' : ''} class="w-4 h-4 rounded border-[#ECEBEB] accent-[#292E2B]" />
      <span>${escapeHtml(brand)}</span>
    </label>`
    )
    .join('');

  const colorWrap = document.getElementById('filter-colors');
  colorWrap.innerHTML = colors
    .map(
      (col) => `
    <button type="button" data-filter-color="${escapeHtml(col)}" title="${escapeHtml(col)}" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border text-xs transition-colors ${
        state.color === col ? 'border-[#292E2B] bg-[#F7F8F6] text-[#292E2B] font-medium' : 'border-[#ECEBEB] text-[#737B75] hover:border-[#737B75]'
      }">
      <span class="w-3 h-3 rounded-full border border-[#292E2B]/20" style="background:${COLOR_SWATCHES[col]}"></span>
      <span>${escapeHtml(col)}</span>
    </button>`
    )
    .join('');

  const matWrap = document.getElementById('filter-materials');
  matWrap.innerHTML = materials
    .map(
      (mat) => `
    <button type="button" data-filter-material="${escapeHtml(mat)}" class="w-full text-left px-2.5 py-1 rounded-[4px] transition-colors ${
        state.material === mat ? 'bg-[#7F9083]/15 text-[#292E2B] font-medium' : 'text-[#737B75] hover:text-[#292E2B]'
      }">
      ${escapeHtml(mat)}
    </button>`
    )
    .join('');

  catWrap.querySelectorAll('[data-filter-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.category = btn.getAttribute('data-filter-cat');
      renderCatalog();
    });
  });

  brandWrap.querySelectorAll('[data-filter-brand]').forEach((chk) => {
    chk.addEventListener('change', () => {
      const b = chk.getAttribute('data-filter-brand');
      if (chk.checked) state.brands.add(b);
      else state.brands.delete(b);
      renderCatalog();
    });
  });

  colorWrap.querySelectorAll('[data-filter-color]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const c = btn.getAttribute('data-filter-color');
      state.color = state.color === c ? '' : c;
      renderCatalog();
    });
  });

  matWrap.querySelectorAll('[data-filter-material]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.getAttribute('data-filter-material');
      state.material = state.material === m ? '' : m;
      renderCatalog();
    });
  });
}

function getFilteredProducts() {
  const products = getProducts();
  const q = state.search.trim().toLowerCase();
  const filtered = products.filter((p) => {
    if (state.category !== 'Усі' && p.category !== state.category) return false;
    if (state.brands.size > 0 && !state.brands.has(p.brand)) return false;
    if (p.price > state.maxPrice) return false;
    if (state.color && !p.colors.some((c) => c.name === state.color)) return false;
    if (state.material && p.material !== state.material) return false;
    if (state.favoritesOnly && !state.favorites.has(p.id)) return false;
    if (q && !`${p.name} ${p.brand} ${p.category} ${p.material} ${p.sku}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const sorted = [...filtered];
  if (state.sort === 'price-asc') sorted.sort((a, b) => a.price - b.price);
  else if (state.sort === 'price-desc') sorted.sort((a, b) => b.price - a.price);
  else if (state.sort === 'name-asc') sorted.sort((a, b) => a.name.localeCompare(b.name, 'uk'));
  else sorted.sort((a, b) => b.popular - a.popular);

  return sorted;
}

function renderChips() {
  const chipsEl = document.getElementById('active-filter-chips');
  const chips = [];
  if (state.category !== 'Усі') chips.push({ label: state.category, clear: () => (state.category = 'Усі') });
  state.brands.forEach((b) => chips.push({ label: b, clear: () => state.brands.delete(b) }));
  if (state.color) chips.push({ label: `Колір: ${state.color}`, clear: () => (state.color = '') });
  if (state.material) chips.push({ label: state.material, clear: () => (state.material = '') });
  if (state.maxPrice < state.priceCeiling) {
    chips.push({
      label: `До ${formatPrice(state.maxPrice)}`,
      clear: () => {
        state.maxPrice = state.priceCeiling;
        document.getElementById('filter-price').value = state.priceCeiling;
        document.getElementById('price-max-label').textContent = `до ${formatPrice(state.priceCeiling)}`;
      },
    });
  }
  if (state.favoritesOnly) chips.push({ label: 'Обране', clear: () => (state.favoritesOnly = false) });

  if (chips.length === 0) {
    chipsEl.classList.add('hidden');
    chipsEl.classList.remove('flex');
    chipsEl.innerHTML = '';
    return;
  }

  chipsEl.classList.remove('hidden');
  chipsEl.classList.add('flex');
  chipsEl.innerHTML = chips
    .map(
      (chip, idx) => `
    <button type="button" data-chip-idx="${idx}" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-[#FFFFFF] border border-[#ECEBEB] text-xs text-[#292E2B] hover:border-[#292E2B]">
      <span>${escapeHtml(chip.label)}</span>
      <span class="text-[#737B75]">×</span>
    </button>`
    )
    .join('');

  chipsEl.querySelectorAll('[data-chip-idx]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const i = Number(btn.getAttribute('data-chip-idx'));
      chips[i].clear();
      renderCatalog();
    });
  });
}

export function renderCatalog() {
  const gridEl = document.getElementById('products-grid');
  const emptyEl = document.getElementById('products-empty');
  const countEl = document.getElementById('products-count');

  buildFilters();
  renderChips();

  const items = getFilteredProducts();
  countEl.textContent = `Товари · ${items.length}`;

  const favBtn = document.getElementById('toggle-favorites-only');
  favBtn.className = state.favoritesOnly
    ? 'text-xs font-medium px-2.5 py-1 rounded-[4px] bg-[#7F9083] text-white transition-colors'
    : 'text-xs font-medium px-2.5 py-1 rounded-[4px] border border-[#737B75]/30 text-[#737B75] hover:border-[#292E2B] hover:text-[#292E2B] transition-colors';

  if (items.length === 0) {
    gridEl.innerHTML = '';
    emptyEl.classList.remove('hidden');
    return;
  }

  emptyEl.classList.add('hidden');
  gridEl.innerHTML = items
    .map((p) => {
      const isFav = state.favorites.has(p.id);
      const dots = p.colors
        .map(
          (c) => `<span title="${escapeHtml(c.name)}" class="w-3.5 h-3.5 rounded-full border border-[#292E2B]/20 inline-block" style="background:${c.hex}"></span>`
        )
        .join('');

      return `
      <article class="group rounded-[8px] bg-[#FFFFFF] border border-[#ECEBEB] hover:border-[#7F9083]/80 p-4 flex flex-col justify-between transition-all">
        <div>
          <div class="relative aspect-square bg-[#FFFFFF] flex items-center justify-center overflow-hidden mb-3">
            <button
              type="button"
              data-open-product="${escapeHtml(p.id)}"
              class="w-full h-full flex items-center justify-center focus:outline-none"
              aria-label="Переглянути ${escapeHtml(p.name)}"
            >
              <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" onerror="this.onerror=null;this.src='./assets/faucet-chrome.jpg'" class="w-4/5 h-4/5 object-contain group-hover:scale-[1.03] transition-transform duration-300" />
            </button>

            <button
              type="button"
              data-toggle-fav="${escapeHtml(p.id)}"
              aria-label="Додати в обране"
              class="absolute top-0 right-0 w-8 h-8 rounded-[6px] flex items-center justify-center transition-colors ${
                isFav ? 'text-[#7F9083]' : 'text-[#737B75] hover:text-[#292E2B]'
              }"
            >
              <svg class="w-4 h-4" viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.8">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
              </svg>
            </button>
          </div>

          <div class="flex items-center justify-between gap-2 mb-2">
            <div class="flex items-center gap-1.5">${dots}</div>
            ${
              p.inStock === false
                ? '<span class="text-[10px] font-medium text-[#737B75] bg-[#F7F8F6] px-1.5 py-0.5 rounded-[3px]">Під замовлення</span>'
                : ''
            }
          </div>

          <p class="text-[11px] text-[#737B75]">${escapeHtml(p.brand)} · ${escapeHtml(p.material)}</p>
          <button
            type="button"
            data-open-product="${escapeHtml(p.id)}"
            class="text-left font-medium text-sm sm:text-[15px] text-[#292E2B] hover:text-[#7F9083] transition-colors mt-1 line-clamp-2"
          >
            ${escapeHtml(p.name)}
          </button>
        </div>

        <div class="pt-4 mt-4 border-t border-[#ECEBEB] flex items-center justify-between gap-2">
          <span class="font-semibold text-sm sm:text-base text-[#292E2B]">${formatPrice(p.price)}</span>
          <button
            type="button"
            data-quick-add="${escapeHtml(p.id)}"
            class="px-3 py-1.5 rounded-[4px] bg-[#292E2B] hover:bg-[#1a1e1c] text-white text-xs font-medium transition-colors shrink-0"
          >
            В кошик
          </button>
        </div>
      </article>`;
    })
    .join('');

  gridEl.querySelectorAll('[data-open-product]').forEach((btn) => {
    btn.addEventListener('click', () => openProductModal(btn.getAttribute('data-open-product')));
  });
  gridEl.querySelectorAll('[data-toggle-fav]').forEach((btn) => {
    btn.addEventListener('click', () => toggleFavorite(btn.getAttribute('data-toggle-fav')));
  });
  gridEl.querySelectorAll('[data-quick-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = findProduct(btn.getAttribute('data-quick-add'));
      if (p) addToCart(p, p.colors[0].name, 1);
    });
  });
}

export function openProductModal(id) {
  const pm = document.getElementById('product-modal');
  const p = findProduct(id);
  if (!p) return;

  pmProduct = p;
  pmColor = p.colors[0].name;
  pmQty = 1;

  const imgEl = document.getElementById('pm-image');
  imgEl.src = p.image;
  imgEl.alt = p.name;
  document.getElementById('pm-category').textContent = p.category;
  document.getElementById('pm-title').textContent = p.name;
  document.getElementById('pm-brand-sku').textContent = `${p.brand} · Артикул ${p.sku}`;
  document.getElementById('pm-price').textContent = formatPrice(p.price);
  document.getElementById('pm-desc').textContent = p.description;
  document.getElementById('pm-material').textContent = p.material;
  document.getElementById('pm-mount').textContent = p.mount;
  document.getElementById('pm-warranty').textContent = p.warranty;
  document.getElementById('pm-qty-val').textContent = '1';

  const stockDot = document.getElementById('pm-stock-dot');
  const stockText = document.getElementById('pm-stock-text');
  if (p.inStock === false) {
    stockDot.className = 'w-2 h-2 rounded-full bg-[#737B75]';
    stockText.textContent = 'Під замовлення';
  } else {
    stockDot.className = 'w-2 h-2 rounded-full bg-[#7F9083]';
    stockText.textContent = 'В наявності · Чернівці';
  }

  const renderPmColors = () => {
    document.getElementById('pm-selected-color').textContent = pmColor;
    const wrap = document.getElementById('pm-colors');
    wrap.innerHTML = p.colors
      .map(
        (c) => `
      <button type="button" data-pm-color="${escapeHtml(c.name)}" title="${escapeHtml(c.name)}" class="w-7 h-7 rounded-full border-2 transition-all flex items-center justify-center ${
          pmColor === c.name ? 'border-[#292E2B] scale-110' : 'border-[#ECEBEB]'
        }">
        <span class="w-5 h-5 rounded-full border border-[#292E2B]/15" style="background:${c.hex}"></span>
      </button>`
      )
      .join('');
    wrap.querySelectorAll('[data-pm-color]').forEach((b) =>
      b.addEventListener('click', () => {
        pmColor = b.getAttribute('data-pm-color');
        renderPmColors();
      })
    );
  };
  renderPmColors();

  pm.classList.remove('hidden');
  pm.classList.add('flex');
  document.body.classList.add('overflow-hidden');
}

export function closeProductModal() {
  const pm = document.getElementById('product-modal');
  pm.classList.add('hidden');
  pm.classList.remove('flex');
  document.body.classList.remove('overflow-hidden');
}

export function initCatalogEvents(onOpenConsult) {
  const pm = document.getElementById('product-modal');
  document.getElementById('pm-close').addEventListener('click', closeProductModal);
  pm.addEventListener('click', (e) => {
    if (e.target === pm) closeProductModal();
  });

  document.getElementById('pm-qty-dec').addEventListener('click', () => {
    if (pmQty > 1) pmQty -= 1;
    document.getElementById('pm-qty-val').textContent = String(pmQty);
  });
  document.getElementById('pm-qty-inc').addEventListener('click', () => {
    pmQty += 1;
    document.getElementById('pm-qty-val').textContent = String(pmQty);
  });
  document.getElementById('pm-add-cart').addEventListener('click', () => {
    if (pmProduct) {
      addToCart(pmProduct, pmColor, pmQty);
      closeProductModal();
      openCart();
    }
  });
  document.getElementById('pm-consult-btn').addEventListener('click', () => {
    const topic = pmProduct ? `${pmProduct.name} (${pmColor})` : 'Консультація';
    closeProductModal();
    if (typeof onOpenConsult === 'function') onOpenConsult(topic);
  });

  document.getElementById('mobile-filter-toggle').addEventListener('click', () => {
    document.getElementById('filters-sidebar').classList.toggle('hidden');
  });

  document.querySelectorAll('[data-category-jump]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.category = btn.getAttribute('data-category-jump');
      renderCatalog();
      document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
    });
  });

  document.getElementById('catalog-search').addEventListener('input', (e) => {
    state.search = e.target.value;
    renderCatalog();
  });
  document.getElementById('catalog-sort').addEventListener('change', (e) => {
    state.sort = e.target.value;
    renderCatalog();
  });
  document.getElementById('filter-price').addEventListener('input', (e) => {
    state.maxPrice = Number(e.target.value);
    document.getElementById('price-max-label').textContent = `до ${formatPrice(state.maxPrice)}`;
    renderCatalog();
  });
  document.getElementById('toggle-favorites-only').addEventListener('click', () => {
    state.favoritesOnly = !state.favoritesOnly;
    renderCatalog();
  });

  const resetAll = () => {
    state.search = '';
    state.category = 'Усі';
    state.brands.clear();
    state.maxPrice = state.priceCeiling;
    state.color = '';
    state.material = '';
    state.favoritesOnly = false;
    document.getElementById('catalog-search').value = '';
    document.getElementById('filter-price').value = state.priceCeiling;
    document.getElementById('price-max-label').textContent = `до ${formatPrice(state.priceCeiling)}`;
    renderCatalog();
  };
  document.getElementById('reset-filters-btn').addEventListener('click', resetAll);
  document.getElementById('empty-reset-btn').addEventListener('click', resetAll);

  window.addEventListener('hydronom:catalog-refresh', renderCatalog);
}
