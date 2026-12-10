import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  CatalogValidationError,
  createProductCatalog,
  parseCatalogCsv,
} from '../src/catalog.ts';
import { OrderValidationError, validateOrderPayload } from '../src/order.ts';

describe('CSV Catalog (src/catalog.ts)', () => {
  it('parses BOM, commas inside quotes, escaped quotes, empty lines, and optional columns', () => {
    const raw = [
      '\uFEFFid,title,price,in_stock,category,description',
      '',
      'HD-100,"Змішувач ""Nord"", чорний матовий",4650,true,"Змішувачі","Латунь, картридж 35 мм"',
      'HD-200,"Ванна акрилова",19800,так,"Ванни","Прямокутна"',
      'HD-300,"Полиця скляна",1200,ні,"Аксесуари","Під замовлення"',
      '',
    ].join('\r\n');

    const products = parseCatalogCsv(raw);
    assert.equal(products.length, 3);

    assert.equal(products[0].id, 'HD-100');
    assert.equal(products[0].title, 'Змішувач "Nord", чорний матовий');
    assert.equal(products[0].price, 4650);
    assert.equal(products[0].inStock, true);
    assert.equal(products[0].category, 'Змішувачі');
    assert.equal(products[0].description, 'Латунь, картридж 35 мм');

    assert.equal(products[1].inStock, true);
    assert.equal(products[2].inStock, false);
  });

  it('supports semicolon delimiter and all truthy/falsy in_stock variants', () => {
    const raw = [
      'id;title;price;in_stock;image_url',
      'A1;Товар 1;100;1;./assets/1.jpg',
      'A2;Товар 2;250.50;yes;./assets/2.jpg',
      'A3;Товар 3;300;false;./assets/3.jpg',
      'A4;Товар 4;400;0;./assets/4.jpg',
    ].join('\n');

    const products = parseCatalogCsv(raw);
    assert.equal(products.length, 4);
    assert.equal(products[0].inStock, true);
    assert.equal(products[1].inStock, true);
    assert.equal(products[1].price, 250.5);
    assert.equal(products[2].inStock, false);
    assert.equal(products[3].inStock, false);
    assert.equal(products[0].image_url, './assets/1.jpg');
  });

  it('reloads cache automatically when mtimeMs changes and preserves cache if new CSV is broken', (t) => {
    const tempDir = mkdtempSync(join(tmpdir(), 'hydronom-csv-test-'));
    t.after(() => rmSync(tempDir, { recursive: true, force: true }));

    const csvFile = join(tempDir, 'products.csv');
    writeFileSync(
      csvFile,
      'id,title,price,in_stock\nHD-1,Змішувач Nord,4500,true\n',
      'utf8',
    );
    const t1 = new Date('2026-01-01T10:00:00Z');
    utimesSync(csvFile, t1, t1);

    const catalog = createProductCatalog(csvFile);
    assert.equal(catalog.getProducts().length, 1);
    assert.equal(catalog.getProductById('HD-1')?.price, 4500);

    // Оновлюємо файл із новим mtimeMs
    writeFileSync(
      csvFile,
      'id,title,price,in_stock\nHD-1,Змішувач Nord,4900,true\nHD-2,Душова система,12400,yes\n',
      'utf8',
    );
    const t2 = new Date('2026-01-01T10:05:00Z');
    utimesSync(csvFile, t2, t2);

    const reloaded = catalog.getProducts();
    assert.equal(reloaded.length, 2);
    assert.equal(catalog.getProductById('HD-1')?.price, 4900);

    // Записуємо битий CSV (незакриті лапки / відсутні колонки) і перевіряємо збереження попереднього кешу
    const errLogs: string[] = [];
    t.mock.method(console, 'error', (...args: unknown[]) => {
      errLogs.push(args.map(String).join(' '));
    });

    writeFileSync(csvFile, 'broken_header_only\n"unclosed quote', 'utf8');
    const t3 = new Date('2026-01-01T10:10:00Z');
    utimesSync(csvFile, t3, t3);

    const fallbackProducts = catalog.getProducts();
    assert.equal(fallbackProducts.length, 2);
    assert.equal(fallbackProducts[0].price, 4900);
    assert.equal(errLogs.length, 1);
  });

  it('calculates totalAmount strictly from server CSV and rejects unknown or out-of-stock products', (t) => {
    const tempDir = mkdtempSync(join(tmpdir(), 'hydronom-price-test-'));
    t.after(() => rmSync(tempDir, { recursive: true, force: true }));

    const csvFile = join(tempDir, 'products.csv');
    writeFileSync(
      csvFile,
      [
        'id,title,price,in_stock',
        'HD-1042,Змішувач Nord,4650,true',
        'HD-2019,Унітаз Alvar,11900,false',
      ].join('\n'),
      'utf8',
    );

    const catalog = createProductCatalog(csvFile);

    // Навіть якщо клієнт спробує передати підроблене поле price у items — сервер ігнорує його й бере 4650 із CSV
    const validated = validateOrderPayload(
      {
        customer: {
          phone: '+380665055956',
          lastName: 'Шевченко',
          firstName: 'Маріна',
        },
        delivery: {
          type: 'branch',
          city: 'Чернівці',
          destination: 'Відділення №1',
        },
        payment: { method: 'iban' },
        items: [{ productId: 'HD-1042', quantity: 2, price: 1 } as unknown as { productId: string; quantity: number }],
      },
      catalog,
    );

    assert.equal(validated.totalAmount, 9300);
    assert.equal(validated.items[0].price, 4650);
    assert.equal(validated.items[0].title, 'Змішувач Nord');

    // Відхилення при in_stock = false
    assert.throws(
      () => catalog.resolveOrderItems([{ productId: 'HD-2019', quantity: 1 }]),
      CatalogValidationError,
    );

    // Відхилення при неіснуючому productId через validateOrderPayload -> OrderValidationError (400)
    assert.throws(
      () =>
        validateOrderPayload(
          {
            customer: { phone: '+380665055956', lastName: 'Коваль', firstName: 'Ігор' },
            delivery: { type: 'postomat', city: 'Київ', destination: 'Поштомат №5021' },
            payment: { method: 'cod' },
            items: [{ productId: 'UNKNOWN-999', quantity: 1 }],
          },
          catalog,
        ),
      OrderValidationError,
    );
  });

  it('loads the real project data/products.csv file without errors', () => {
    const projectCatalog = createProductCatalog('data/products.csv');
    const items = projectCatalog.getProducts();
    assert.ok(items.length >= 3);
    assert.ok(items.every((p) => p.id && p.title && p.price > 0));
  });
});
