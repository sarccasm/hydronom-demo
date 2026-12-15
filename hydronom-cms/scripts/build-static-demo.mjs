#!/usr/bin/env node
/**
 * Збирає статичну демонстраційну версію вітрини для GitHub Pages.
 *
 * Що робить:
 *  1. збирає сайт у демо-режимі (адреса /hydronom-demo/preview, окрема тека .next-demo);
 *  2. запускає його на порожній тимчасовій базі, куди сам завантажується демо-каталог із data/products.csv;
 *  3. обходить усі сторінки й зберігає їх як HTML-файли;
 *  4. копіює скрипти, стилі й картинки та виправляє шляхи до картинок під адресу демо.
 *
 * Використання (із папки hydronom-cms):
 *   node scripts/build-static-demo.mjs <тека-призначення> [--clean]
 * Тека-призначення стає вмістом адреси /hydronom-demo/preview (у гілці gh-pages це тека preview).
 * Без --clean тека має бути порожньою або не існувати.
 *
 * У демо працюють перегляд, фільтри, пошук, обране, порівняння й кошик у браузері.
 * Оформлення замовлення й адмінка вимкнені: статична версія не має сервера.
 */
import { spawn, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const BASE = process.env.DEMO_BASE_PATH ?? '/hydronom-demo/preview'
const SITE = process.env.DEMO_SITE_URL ?? 'https://sarccasm.github.io'
const PORT = Number(process.env.DEMO_PORT ?? 3200)
const ORIGIN = `http://localhost:${PORT}`
const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next')

const args = process.argv.slice(2)
const clean = args.includes('--clean')
const target = args.find((arg) => !arg.startsWith('--'))
if (!target) {
  console.error('Вкажіть теку призначення: node scripts/build-static-demo.mjs <тека> [--clean]')
  process.exit(1)
}
const out = path.resolve(target)
if (out === root || root.startsWith(out + path.sep)) {
  console.error('Тека призначення не може бути папкою проєкту або її батьківською.')
  process.exit(1)
}
if (existsSync(out) && readdirSync(out).length > 0) {
  if (!clean) {
    console.error(`Тека ${out} не порожня. Додайте --clean, щоб її очистити.`)
    process.exit(1)
  }
  rmSync(out, { recursive: true, force: true })
}
mkdirSync(out, { recursive: true })

const dummySecret = 'static-demo-secret-0123456789-abcdefghijkl'
const env = {
  ...process.env,
  DEMO_STATIC: 'true',
  DEMO_BASE_PATH: BASE,
  PAYLOAD_SECRET: dummySecret,
  NEXT_TELEMETRY_DISABLED: '1',
}

console.log('1/5 Збірка сайту в демо-режимі…')
// Next сам дописує в tsconfig.json шляхи до теки збірки; після збірки повертаємо файл як був.
const tsconfigPath = path.join(root, 'tsconfig.json')
const tsconfigBefore = readFileSync(tsconfigPath)
const build = spawnSync(process.execPath, [nextBin, 'build'], { cwd: root, env, stdio: 'inherit' })
writeFileSync(tsconfigPath, tsconfigBefore)
if (build.status !== 0) process.exit(build.status ?? 1)

const tmp = mkdtempSync(path.join(os.tmpdir(), 'hydronom-demo-'))
const dbUrl = 'file:' + path.join(tmp, 'demo.db').replaceAll('\\', '/')
let server = null

function stopServer() {
  if (!server || server.killed) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(server.pid), '/T', '/F'], { stdio: 'ignore' })
  else server.kill('SIGTERM')
}
process.on('exit', stopServer)

async function waitForServer() {
  const deadline = Date.now() + 180_000
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${ORIGIN}${BASE}/`)
      if (res.status === 200) return
    } catch {
      /* сервер ще стартує */
    }
    await new Promise((resolve) => setTimeout(resolve, 1500))
  }
  throw new Error('Сервер не запустився за 3 хвилини.')
}

/** fetch із повторами: у перші секунди сервер ще завантажує каталог і може обірвати з'єднання. */
async function fetchRetry(url, attempts = 5) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fetch(url)
    } catch (error) {
      if (attempt >= attempts) throw error
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt))
    }
  }
}

async function getJson(url) {
  const res = await fetchRetry(url)
  if (!res.ok) throw new Error(`${url}: ${res.status}`)
  return res.json()
}

async function collectAll(collection) {
  const docs = []
  for (let page = 1; ; page++) {
    const data = await getJson(`${ORIGIN}${BASE}/api/${collection}/?limit=100&page=${page}&depth=0`)
    docs.push(...data.docs)
    if (!data.hasNextPage) return docs
  }
}

try {
  console.log('2/5 Запуск сайту на тимчасовій базі…')
  server = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
    cwd: root,
    env: { ...env, NODE_ENV: 'production', DATABASE_URI: dbUrl, AUTO_SEED_CSV: 'true' },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
  await waitForServer()

  console.log('3/5 Обхід сторінок…')
  const [categories, products, brands] = await Promise.all([
    collectAll('categories'),
    collectAll('products'),
    collectAll('brands'),
  ])
  const routes = [
    '/', '/katalog/', '/akcii/', '/brendy/', '/obrane/', '/kabinet/', '/poshuk/', '/pro-kompaniyu/', '/dostavka-ta-oplata/',
    '/harantiya/', '/kontakty/', '/dlya-profesionaliv/', '/oferta/', '/politika-konfidentsiynosti/', '/povernennya/',
    ...categories.map((item) => `/c/${encodeURIComponent(item.slug)}/`),
    ...products.map((item) => `/product/${encodeURIComponent(item.slug)}/`),
    ...brands.map((item) => `/brendy/${encodeURIComponent(item.slug)}/`),
  ]

  const failed = []
  for (const route of routes) {
    const res = await fetchRetry(`${ORIGIN}${BASE}${route}`)
    if (res.status !== 200) {
      failed.push(`${route}: ${res.status}`)
      continue
    }
    const file = path.join(out, decodeURIComponent(route), 'index.html')
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, await res.text())
  }
  if (failed.length) throw new Error(`Не вдалося зберегти сторінки:\n${failed.join('\n')}`)
  console.log(`   збережено сторінок: ${routes.length}`)

  console.log('4/5 Копіювання скриптів, стилів і картинок…')
  cpSync(path.join(root, '.next-demo', 'static'), path.join(out, '_next', 'static'), { recursive: true })
  cpSync(path.join(root, 'public', 'assets'), path.join(out, 'assets'), { recursive: true })

  console.log('5/5 Виправлення шляхів…')
  // Картинки задані в коді як /assets/..., а демо стоїть не в корені домену.
  const assetPath = /(["'(=,:\s])\/assets\//g
  const textFile = /\.(html|js|css|txt|json)$/
  let patched = 0
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (textFile.test(entry.name)) {
        const before = readFileSync(full, 'utf8')
        const after = before
          .replace(assetPath, `$1${BASE}/assets/`)
          .replaceAll(`http://localhost:3000`, `${SITE}${BASE}`)
          .replaceAll(`http://localhost:${PORT}`, `${SITE}${BASE}`)
        if (after !== before) {
          writeFileSync(full, after)
          patched++
        }
      }
    }
  }
  walk(out)
  console.log(`   змінено файлів: ${patched}`)
  console.log(`Готово: ${out}`)
} finally {
  stopServer()
  rmSync(tmp, { recursive: true, force: true })
}
