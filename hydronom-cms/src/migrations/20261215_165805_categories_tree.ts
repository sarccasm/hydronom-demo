import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

/**
 * Дерево категорій: батьківська категорія і список фільтрів категорії.
 *
 * Автоматично згенерована міграція перебудовувала таблицю categories, а це не працює
 * на базі з товарами (зовнішній ключ products.category_id). Тому стовпець додається
 * через ALTER TABLE. Стара типова картинка категорії (image_url за замовчуванням)
 * у базі лишається; вітрина вважає її порожньою.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`categories\` ADD \`parent_id\` integer REFERENCES categories(id) ON DELETE set null;`)
  await db.run(sql`CREATE INDEX \`categories_parent_idx\` ON \`categories\` (\`parent_id\`);`)
  await db.run(sql`CREATE TABLE \`categories_filter_specs\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`key\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`categories\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`categories_filter_specs_order_idx\` ON \`categories_filter_specs\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`categories_filter_specs_parent_id_idx\` ON \`categories_filter_specs\` (\`_parent_id\`);`)
}

/** Відкат прибирає фільтри категорій. Стовпець parent_id лишається: SQLite не вміє безпечно видаляти стовпець із зовнішнім ключем. */
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`categories_filter_specs\`;`)
  await db.run(sql`DROP INDEX IF EXISTS \`categories_parent_idx\`;`)
}
