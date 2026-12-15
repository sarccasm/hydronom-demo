import { FALLBACK_PRODUCTS, ORDER_EMAIL, WEB3FORMS_ACCESS_KEY } from './config.js';

let productsList = [...FALLBACK_PRODUCTS];

export const state = {
  search: '',
  category: 'Усі',
  brands: new Set(),
  priceCeiling: 40000,
  maxPrice: 40000,
  color: '',
  material: '',
  sort: 'popular',
  favoritesOnly: false,
  favorites: new Set(JSON.parse(localStorage.getItem('hydronom_favorites') || '[]')),
  cart: JSON.parse(localStorage.getItem('hydronom_cart') || '[]'),
};

export const getProducts = () => productsList;

export const setProducts = (newProducts) => {
  productsList = newProducts;
};

export const findProduct = (idOrSku) =>
  productsList.find((p) => p.id === idOrSku || p.sku === idOrSku);

export const saveState = () => {
  localStorage.setItem('hydronom_favorites', JSON.stringify([...state.favorites]));
  localStorage.setItem('hydronom_cart', JSON.stringify(state.cart));
};

export const formatPrice = (num) =>
  num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₴';

export const formatPriceGrn = (num) =>
  num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' грн';

export const escapeHtml = (str) =>
  String(str).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]));

export const buildMailtoHref = (subject, bodyText) =>
  `mailto:${ORDER_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyText)}`;

export const openMailDraft = (subject, bodyText) => {
  window.location.href = buildMailtoHref(subject, bodyText);
};

export async function sendViaWeb3Forms(subject, fields) {
  const res = await fetch('https://api.web3forms.com/submit', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      access_key: WEB3FORMS_ACCESS_KEY.trim(),
      subject,
      from_name: 'Hydronom Website',
      ...fields,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Web3Forms error');
  }
  return data;
}
