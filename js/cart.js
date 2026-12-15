import { state, findProduct, saveState, formatPrice } from './state.js';

let toastTimer = null;

export function showToast(msg) {
  const toast = document.getElementById('toast');
  const toastText = document.getElementById('toast-text');
  if (!toast || !toastText) return;

  toastText.textContent = msg;
  toast.classList.remove('hidden');
  toast.classList.add('flex');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
    toast.classList.remove('flex');
  }, 2400);
}

export function updateBadges() {
  const wishlistBadge = document.getElementById('wishlist-badge');
  const cartBadge = document.getElementById('cart-badge');

  const favCount = state.favorites.size;
  if (wishlistBadge) {
    wishlistBadge.textContent = String(favCount);
    wishlistBadge.classList.toggle('hidden', favCount === 0);
    wishlistBadge.classList.toggle('flex', favCount > 0);
  }

  const cartCount = state.cart.reduce((sum, item) => sum + item.qty, 0);
  if (cartBadge) {
    cartBadge.textContent = String(cartCount);
    cartBadge.classList.toggle('hidden', cartCount === 0);
    cartBadge.classList.toggle('flex', cartCount > 0);
  }
}

export function toggleFavorite(id) {
  if (state.favorites.has(id)) {
    state.favorites.delete(id);
    showToast('Видалено з обраного');
  } else {
    state.favorites.add(id);
    showToast('Додано в обране');
  }
  saveState();
  updateBadges();
  window.dispatchEvent(new CustomEvent('hydronom:catalog-refresh'));
}

export function addToCart(product, colorName, qty) {
  const existing = state.cart.find((item) => item.id === product.id && item.color === colorName);
  if (existing) existing.qty += qty;
  else state.cart.push({ id: product.id, color: colorName, qty });
  saveState();
  updateBadges();
  renderCart();
  showToast(`${product.name} додано в кошик`);
}

export function renderCart() {
  const wrap = document.getElementById('cart-items-wrap');
  const subtitle = document.getElementById('cart-subtitle');
  const totalEl = document.getElementById('cart-total');
  const footerEl = document.getElementById('cart-footer');
  if (!wrap || !subtitle || !totalEl || !footerEl) return;

  const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
  subtitle.textContent = `${totalQty} товар${totalQty === 1 ? '' : totalQty >= 2 && totalQty <= 4 ? 'и' : 'ів'}`;

  if (state.cart.length === 0) {
    wrap.innerHTML = `
      <div class="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
        <p class="font-display font-medium text-base text-[#292E2B]">Ваш кошик порожній</p>
        <p class="text-sm text-[#737B75] max-w-xs">Оберіть сантехніку в каталозі, щоб оформити замовлення або резерв у Чернівцях.</p>
      </div>`;
    totalEl.textContent = '0 ₴';
    footerEl.classList.add('hidden');
    return;
  }

  footerEl.classList.remove('hidden');
  let sum = 0;

  wrap.innerHTML = state.cart
    .map((entry, index) => {
      const p = findProduct(entry.id);
      if (!p) return '';
      const lineSum = p.price * entry.qty;
      sum += lineSum;

      return `
      <div class="flex gap-3.5 pb-4 border-b border-[#ECEBEB]">
        <img src="${p.image}" alt="${p.name}" onerror="this.onerror=null;this.src='./assets/faucet-chrome.jpg'" class="w-16 h-16 rounded-[6px] border border-[#ECEBEB] object-contain bg-[#FFFFFF] p-1 shrink-0" />
        <div class="flex-1 min-w-0">
          <div class="flex items-start justify-between gap-2">
            <p class="text-sm font-medium text-[#292E2B] leading-snug">${p.name}</p>
            <button type="button" data-cart-remove="${index}" class="text-xs text-[#737B75] hover:text-[#292E2B]" aria-label="Видалити">×</button>
          </div>
          <p class="text-xs text-[#737B75] mt-0.5">${entry.color}</p>
          <div class="flex items-center justify-between mt-2.5">
            <div class="inline-flex items-center border border-[#ECEBEB] rounded-[4px] bg-[#F7F8F6] text-xs">
              <button type="button" data-cart-dec="${index}" class="w-7 h-7 hover:bg-[#ECEBEB]">−</button>
              <span class="w-7 text-center font-medium">${entry.qty}</span>
              <button type="button" data-cart-inc="${index}" class="w-7 h-7 hover:bg-[#ECEBEB]">+</button>
            </div>
            <span class="text-sm font-semibold text-[#292E2B]">${formatPrice(lineSum)}</span>
          </div>
        </div>
      </div>`;
    })
    .join('');

  totalEl.textContent = formatPrice(sum);

  wrap.querySelectorAll('[data-cart-inc]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.getAttribute('data-cart-inc'));
      state.cart[i].qty += 1;
      saveState();
      updateBadges();
      renderCart();
    })
  );
  wrap.querySelectorAll('[data-cart-dec]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.getAttribute('data-cart-dec'));
      if (state.cart[i].qty > 1) state.cart[i].qty -= 1;
      else state.cart.splice(i, 1);
      saveState();
      updateBadges();
      renderCart();
    })
  );
  wrap.querySelectorAll('[data-cart-remove]').forEach((b) =>
    b.addEventListener('click', () => {
      const i = Number(b.getAttribute('data-cart-remove'));
      state.cart.splice(i, 1);
      saveState();
      updateBadges();
      renderCart();
    })
  );
}

export function openCart() {
  const cartDrawer = document.getElementById('cart-drawer');
  renderCart();
  cartDrawer.classList.remove('hidden');
  cartDrawer.classList.add('flex');
  document.body.classList.add('overflow-hidden');
}

export function closeCart() {
  const cartDrawer = document.getElementById('cart-drawer');
  cartDrawer.classList.add('hidden');
  cartDrawer.classList.remove('flex');
  document.body.classList.remove('overflow-hidden');
}

export function initCartEvents() {
  const cartDrawer = document.getElementById('cart-drawer');
  document.getElementById('header-cart-btn').addEventListener('click', openCart);
  document.getElementById('cart-close').addEventListener('click', closeCart);
  cartDrawer.addEventListener('click', (e) => {
    if (e.target === cartDrawer) closeCart();
  });
}
