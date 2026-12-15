# Hydronom: інтернет-магазин (м. Чернівці)

Інтернет-магазин сантехніки, опалення та інженерних систем **Hydronom**. Основа проєкту, магазин і CRM в одному застосунку, лежить у папці [`hydronom-cms`](hydronom-cms/): Payload CMS 3 + Next.js, база SQLite, Telegram-бот для замовлень. Запуск, налаштування, імпорт прайсу й безпека описані в [`hydronom-cms/README.md`](hydronom-cms/README.md).

## Структура репозиторію

```text
hydronom-demo/
├── hydronom-cms/    # Магазин, адмінка (CRM) і Telegram-бот: основний продукт
├── src/, test/,     # Ранній прототип бота на чистому Node.js; магазин і бот тепер працюють у hydronom-cms
│   package.json,
│   data/, ...
└── README.md
```

## Демо-сторінка

Статична демонстраційна версія вітрини опублікована на GitHub Pages: https://sarccasm.github.io/hydronom-demo/ (відкривається `/preview/`). Це згенерований знімок, тому він лежить не в `main`, а в окремій гілці `gh-pages` (вона обслуговує Pages). Код продукту з нею не пов'язаний.

## Швидкий старт

```sh
cd hydronom-cms
npm ci
npm run dev
```

Вітрина: http://localhost:3000/. Потрібен Node.js 22.23.5 або новіший; докладніше в [`hydronom-cms/README.md`](hydronom-cms/README.md).
