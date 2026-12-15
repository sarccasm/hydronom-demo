import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'

const db = new DatabaseSync('data/hydronom.db')
const now = new Date().toISOString()

// Existing categories and images are used for this local preview only.
const records = [
  ['D01','Змішувач для умивальника Lumo 110','zmishuvachi','faucet-chrome.jpg',2750,'Латунь','deck','Висота виливу','110 мм'],
  ['D02','Високий змішувач Brio 240','zmishuvachi','faucet-black.jpg',3790,'Латунь','deck','Висота виливу','240 мм'],
  ['D03','Настінний змішувач Nami 180','zmishuvachi','faucet-chrome.jpg',4200,'Нержавіюча сталь','wall','Довжина виливу','180 мм'],
  ['D04','Змішувач прихованого монтажу Vetra','zmishuvachi','faucet-black.jpg',5690,'Латунь','concealed','Довжина виливу','200 мм'],
  ['D05','Підлоговий змішувач Alto для ванни','zmishuvachi','faucet-chrome.jpg',13600,'Латунь','floor','Висота виливу','920 мм'],
  ['D06','Компактний змішувач Pico 90','zmishuvachi','faucet-chrome.jpg',2190,'Латунь','deck','Висота виливу','90 мм'],
  ['D07','Душова система Runa з термостатом','dushovi-systemy','shower-system.jpg',11800,'Латунь','Настінний','Діаметр верхнього душу','250 мм'],
  ['D08','Душова стійка Mora Slim','dushovi-systemy','shower-system.jpg',5890,'Нержавіюча сталь','Настінний','Висота стійки','1000 мм'],
  ['D09','Душова система Lido 300','dushovi-systemy','shower-system.jpg',14900,'Латунь','Настінний','Діаметр верхнього душу','300 мм'],
  ['D10','Ванна акрилова Mira 150×70','vanny','bathtub-freestanding.jpg',13900,'Акрил','Пристінний','Розмір','1500 × 700 мм'],
  ['D11','Ванна окремостояча Duna 170×80','vanny','bathtub-freestanding.jpg',28700,'Акрил','Підлоговий','Розмір','1700 × 800 мм'],
  ['D12','Ванна акрилова Lina 160×75','vanny','bathtub-freestanding.jpg',18400,'Акрил','Пристінний','Розмір','1600 × 750 мм'],
  ['D13','Підвісний унітаз Viken Compact','unitazy-ta-instalyatsiyi','toilet-wallhung.jpg',8400,'Кераміка','Підвісний','Глибина','490 мм'],
  ['D14','Комплект інсталяції й унітаза Lysa','unitazy-ta-instalyatsiyi','toilet-wallhung.jpg',15100,'Кераміка та сталь','Прихована рама','Ширина рами','500 мм'],
  ['D15','Тумба з умивальником Riva 60','mebli-ta-umyvalnyky','vanity-basin.jpg',13200,'Дерево та кераміка','Підвісний','Ширина','600 мм'],
  ['D16','Накладний умивальник Lune 45','mebli-ta-umyvalnyky','vanity-basin.jpg',4450,'Кераміка','На стільницю','Ширина','450 мм'],
  ['D17','Тумба з умивальником Nera 100','mebli-ta-umyvalnyky','vanity-basin.jpg',24500,'Дерево та кераміка','Підвісний','Ширина','1000 мм'],
  ['D18','Рушникосушка Tero 500×800','rushnykosushky','towel-warmer.jpg',6400,'Нержавіюча сталь','Настінний','Розмір','500 × 800 мм'],
  ['D19','Електрична рушникосушка Eira 450','rushnykosushky','towel-warmer.jpg',7800,'Сталь','Настінний','Ширина','450 мм'],
  ['D20','Килимок для ванної Sona 50×80','aksesuary','accessories-set.jpg',690,'Бавовна','На підлогу','Розмір','500 × 800 мм'],
  ['D21','Настінне дзеркало Vika 60','aksesuary','accessories-set.jpg',2490,'Скло','Настінний','Діаметр','600 мм'],
  ['D22','Полиця для душу Nook 25','aksesuary','accessories-set.jpg',980,'Нержавіюча сталь','Настінний','Ширина','250 мм'],
  ['D23','Тримач туалетного паперу Tila','aksesuary','accessories-set.jpg',560,'Нержавіюча сталь','Настінний','Ширина','150 мм'],
]
assert.equal(records.length, 23)

const labels = { deck: 'На поверхню', wall: 'Настінний', concealed: 'Прихований', floor: 'Підлоговий' }
const addBrand = db.prepare("insert or ignore into brands (title,slug,created_at,updated_at) values (?,?,?,?)")
const getBrand = db.prepare('select id from brands where slug = ?')
const findCategory = db.prepare('select id from categories where slug = ?')
const findProduct = db.prepare('select id from products where sku = ?')
const addProduct = db.prepare(`insert or ignore into products
  (sku,title,slug,price,in_stock,category_id,brand_id,image_url,description,material,mount,warranty,faucet_mount,created_at,updated_at)
  values (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
const addSpec = db.prepare('insert or ignore into products_specifications (_order,_parent_id,id,key,value) values (?,?,?,?,?)')
const addVariant = db.prepare('insert or ignore into products_variants (_order,_parent_id,id,sku,finish,price,stock) values (?,?,?,?,?,?,?)')
const addLink = db.prepare(`insert into products_rels ("order",parent_id,path,products_id)
  select ?,?,'relatedProducts',? where not exists (
    select 1 from products_rels where parent_id=? and path='relatedProducts' and products_id=?
  )`)
const byCategory = {
  'zmishuvachi': ['D21','D22','HD-7020'],
  'vanny': ['D20','D22','HD-7020'],
  'mebli-ta-umyvalnyky': ['D21','HD-7020','D20'],
  'unitazy-ta-instalyatsiyi': ['D23','D20','HD-7020'],
  'dushovi-systemy': ['D22','D20','HD-7020'],
  'rushnykosushky': ['D20','HD-7020','D21'],
  'aksesuary': ['D20','D21','D22','D23','HD-7020'],
}

db.exec('begin immediate')
try {
  addBrand.run('Hydronom Demo','hydronom-demo',now,now)
  const brand = getBrand.get('hydronom-demo')
  assert.ok(brand)
  for (const [sku,title,category,image,price,material,mount,key,value] of records) {
    const section = findCategory.get(category)
    assert.ok(section,category)
    const faucet = category === 'zmishuvachi'
    const stock = sku === 'D06' ? 0 : 4
    const modelSku = 'DEMO-' + sku
    addProduct.run(modelSku,title,'hydronom-demo-'+sku.toLowerCase(),price,stock > 0 ? 1 : 0,section.id,brand.id,
      '/assets/'+image,'Тестова позиція Hydronom. Фото ілюстративне.',material,
      faucet ? labels[mount] : mount,'Демо',faucet ? mount : null,now,now)
    const product = findProduct.get(modelSku)
    addSpec.run(1,product.id,modelSku+'-spec',key,value)
    const variants = faucet || category === 'dushovi-systemy' || sku === 'D22' || sku === 'D23'
      ? [['C','Хром',price,stock],['B','Чорний матовий',price+350,stock ? 2 : 0]]
      : [[ 'S', category === 'vanny' || category === 'unitazy-ta-instalyatsiyi' || category === 'mebli-ta-umyvalnyky'
        ? 'Білий' : 'Стандарт', price, stock ]]
    for (const [index,[suffix,finish,cost,onHand]] of variants.entries()) {
      addVariant.run(index+1,product.id,modelSku+'-variant-'+suffix,modelSku+'-'+suffix,finish,cost,onHand)
    }
  }
  const catalog = db.prepare('select p.id,p.sku,c.slug as category from products p join categories c on c.id=p.category_id').all()
  for (const product of catalog) {
    const choices = byCategory[product.category] ?? []
    choices.forEach((target,index) => {
      const sku = target.startsWith('D') ? 'DEMO-'+target : target
      if (sku === product.sku) return
      const accessory = findProduct.get(sku)
      assert.ok(accessory)
      addLink.run(-10+index,product.id,accessory.id,product.id,accessory.id)
    })
  }
  assert.equal(catalog.length,35)
  db.exec('commit')
  console.log('Verified 35 products across all 7 categories in the local preview.')
} catch (error) {
  db.exec('rollback')
  throw error
}
