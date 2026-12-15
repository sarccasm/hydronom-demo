// ================= НАЛАШТУВАННЯ МАГАЗИНУ HYDRONOM =================

// 1. Базова адреса бекенду замовлень і каталогу (Telegram-бот + CSV API).
// На локальній розробці автоматично підключається http://localhost:3001, на продакшені вкажіть URL вашого VPS/бекенду:
export const ORDER_API_BASE_URL =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3001'
    : '';

// Основний Excel-файл каталогу (.xlsx або .xls) та резервний CSV (коли API не запущено):
export const EXCEL_CATALOG_URL = './data/products.xlsx';
export const CSV_CATALOG_URL = './data/products.csv';

// 2. Банківські реквізити власника для оплати за IBAN:
export const OWNER_PAYMENT_DETAILS = {
  recipient: 'ШЕВЧЕНКО МАРІНА ВАСИЛІВНА',
  edrpou: '3017400907',
  iban: 'UA233563340000026005500126937',
  bank: 'Філія ЧЕРНІВЕЦЬКЕ ОУ АТ "ОЩАДБАНК"',
  mfo: '356334',
  purpose: 'Оплата за товар',
};

// 3. Пошта для замовлень та ключ Web3Forms (https://web3forms.com/) для автоматичної доставки у фоні:
export const ORDER_EMAIL = 'hydronom@hydronom.shop';
export const WEB3FORMS_ACCESS_KEY = '';

// 4. Палітра кольорів / покриттів сантехніки:
export const COLOR_SWATCHES = {
  'Хром': '#D1D5DB',
  'Нержавіюча сталь': '#9CA3AF',
  'Чорний матовий': '#292E2B',
  'Графіт': '#4B5563',
  'Латунь': '#B59B6A',
  'Білий': '#FFFFFF',
};

// 5. Резервний каталог (використовується лише якщо сайт відкрито офлайн через file:// без сервера):
export const FALLBACK_PRODUCTS = [
  {
    id: 'HD-1042',
    sku: 'HD-1042',
    name: 'Змішувач для умивальника Nord',
    category: 'Змішувачі',
    brand: 'Hansgrohe',
    price: 4650,
    popular: 100,
    inStock: true,
    material: 'Латунь',
    mount: 'Настільний / на умивальник',
    warranty: '5 років',
    image: './assets/faucet-chrome.jpg',
    colors: [
      { name: 'Хром', hex: '#D1D5DB' },
      { name: 'Нержавіюча сталь', hex: '#9CA3AF' },
      { name: 'Чорний матовий', hex: '#292E2B' },
    ],
    description: 'Лаконічний одноважільний змішувач із плавним ходом керамічного картриджа та економічним аератором.',
  },
  {
    id: 'HD-1088',
    sku: 'HD-1088',
    name: 'Високий змішувач Kors Matte',
    category: 'Змішувачі',
    brand: 'Kludi',
    price: 6200,
    popular: 94,
    inStock: true,
    material: 'Латунь',
    mount: 'На стільницю біля чаші',
    warranty: '5 років',
    image: './assets/faucet-black.jpg',
    colors: [
      { name: 'Чорний матовий', hex: '#292E2B' },
      { name: 'Графіт', hex: '#4B5563' },
      { name: 'Латунь', hex: '#B59B6A' },
    ],
    description: 'Архітектурний високий змішувач для накладних умивальників із матовим зносостійким покриттям.',
  },
  {
    id: 'HD-2019',
    sku: 'HD-2019',
    name: 'Підвісний унітаз Alvar Rimless',
    category: 'Унітази та інсталяції',
    brand: 'Villeroy & Boch',
    price: 11900,
    popular: 98,
    inStock: true,
    material: 'Кераміка',
    mount: 'Підвісний на інсталяцію',
    warranty: '10 років',
    image: './assets/toilet-wallhung.jpg',
    colors: [{ name: 'Білий', hex: '#FFFFFF' }],
    description: 'Безобідковий підвісний унітаз із брудовідштовхувальним покриттям та ультратонким сидінням Soft-Close.',
  },
  {
    id: 'HD-3012',
    sku: 'HD-3012',
    name: 'Душова система Skagen Rain',
    category: 'Душові системи',
    brand: 'Grohe',
    price: 12400,
    popular: 95,
    inStock: true,
    material: 'Нержавіюча сталь',
    mount: 'Настінний із термостатом',
    warranty: '5 років',
    image: './assets/shower-system.jpg',
    colors: [
      { name: 'Хром', hex: '#D1D5DB' },
      { name: 'Нержавіюча сталь', hex: '#9CA3AF' },
      { name: 'Чорний матовий', hex: '#292E2B' },
    ],
    description: 'Термостатична душова колона з широким верхнім тропічним диском та 3-режимною ручною лійкою.',
  },
];
