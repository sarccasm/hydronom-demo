# Hydronom — Інтернет-магазин сантехніки (м. Чернівці)

Сучасний інтернет-магазин сантехніки та товарів для ванної кімнати **Hydronom** у стилі **Modern Minimalism × Scandinavian**.

- **Основний сайт:** https://sarccasm.github.io/hydronom-demo/
- **Швидкі посилання (Link-in-Bio):** https://sarccasm.github.io/hydronom-demo/links.html

---

## Структура проєкту

```text
hydronom-demo/
├── index.html                  # Семантична HTML-розмітка магазину
├── links.html                  # Сторінка швидких посилань для соцмереж
├── README.md                   # Документація проєкту
├── css/
│   └── styles.css              # Кастомні стилі дизайн-системи (палітра, типографіка, повзунки)
├── data/
│   ├── products.xlsx           # Основний Excel-файл каталогу (.xlsx), який сайт читає напряму
│   └── products.csv            # Резервна CSV-копія каталогу
├── assets/                     # Студійні зображення товарів на білому фоні
└── js/
    ├── config.js               # Налаштування магазину (IBAN реквізити, пошта, Web3Forms, кольори)
    ├── state.js                # Стан додатку (кошик, обране, фільтри, форматування цін)
    ├── catalog-loader.js       # Пряме завантаження Excel (.xlsx/.xls через SheetJS) та CSV
    ├── catalog-ui.js           # Фільтри, чіпси, сітка карток товарів та картка товару
    ├── cart.js                 # Логіка кошика, обраного та сповіщень
    ├── novaposhta.js           # Клієнт публічного API Нової Пошти (міста, відділення, поштомати)
    ├── checkout.js             # Покрокове оформлення замовлення (1-2-3) та реквізити IBAN
    └── main.js                 # Головна точка входу (ES Module)
```

---

## Як оновлювати товари через Excel

1. Відкрийте файл **`data/products.xlsx`** у Microsoft Excel.
2. Змініть ціни, наявність (`Так` / `Ні`), описи або додайте нові рядки з товарами.
3. Збережіть файл (`Ctrl + S`) і замініть `data/products.xlsx` у репозиторії.
   - Сайт автоматично читає `.xlsx` напряму у браузері (через SheetJS), а також підтримує будь-який `.csv` у `data/products.csv` (`UTF-8` і `Windows-1251`, роздільники `;` та `,`).

---

## Основні налаштування (`js/config.js`)

Усі реквізити й контакти зібрані в одному файлі `js/config.js`:
- `EXCEL_CATALOG_URL` — шлях до Excel-файлу (`./data/products.xlsx`).
- `OWNER_PAYMENT_DETAILS` — реквізити Ощадбанку (Отримувач, ЄДРПОУ/ІПН, IBAN, Банк, МФО, Призначення платежу `Оплата за товар`).
- `ORDER_EMAIL` — електронна пошта магазину (`hydronom@hydronom.shop`).
- `WEB3FORMS_ACCESS_KEY` — ключ із [web3forms.com](https://web3forms.com/) для автоматичної фонової доставки замовлень на пошту.

---

## Локальний запуск

### 1. Бекенд каталогу, замовлень та Telegram-бота (Node.js 22+ / TypeScript)

Сервіс реалізовано на чистому Node.js (`node:http`, `node:sqlite`, `node:fs`, `node:test`) та бібліотеці `grammY` без сторонніх фреймворків:

```bash
npm install
cp .env.example .env
# Заповніть TELEGRAM_BOT_TOKEN та TELEGRAM_CHAT_ID у .env
npm start
```

Корисні команди:
- `npm test` — запуск модульних тестів (`node:test` + `node:assert/strict`)
- `npm run typecheck` — перевірка типів TypeScript (`tsc --noEmit`)
- `GET http://localhost:3001/api/products` — актуальний каталог із `data/products.csv` (перечитується автоматично при оновленні файлу на диску без перезапуску сервера)
- `POST http://localhost:3001/api/orders` — прийом замовлення зі звіркою цін по серверному CSV, збереженням у SQLite (`data/orders.sqlite`) та гарантованою доставкою в Telegram із ретраями (`15, 30, 60, 120, 240` хв)

### 2. Статичний фронтенд

Через використання ES-модулів (`<script type="module">`) запускайте сайт через будь-який локальний HTTP-сервер, наприклад:

```bash
python -m http.server 8765
```

Після чого відкрийте `http://localhost:8765/` (на `localhost` фронтенд автоматично підключається до `http://localhost:3001`).
