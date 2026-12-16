import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_orders_items\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`product_sku\` text NOT NULL,
  	\`title\` text,
  	\`color\` text,
  	\`quantity\` numeric NOT NULL,
  	\`unit_price\` numeric,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_orders_items\`("_order", "_parent_id", "id", "product_sku", "title", "color", "quantity", "unit_price") SELECT "_order", "_parent_id", "id", "product_sku", "title", "color", "quantity", "unit_price" FROM \`orders_items\`;`)
  await db.run(sql`DROP TABLE \`orders_items\`;`)
  await db.run(sql`ALTER TABLE \`__new_orders_items\` RENAME TO \`orders_items\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`orders_items_order_idx\` ON \`orders_items\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`orders_items_parent_id_idx\` ON \`orders_items\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`__new_orders\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order_number\` text,
  	\`status\` text DEFAULT 'new' NOT NULL,
  	\`ttn\` text,
  	\`public_token\` text,
  	\`request_key\` text,
  	\`customer_last_name\` text NOT NULL,
  	\`customer_first_name\` text NOT NULL,
  	\`customer_phone\` text NOT NULL,
  	\`customer_name\` text,
  	\`delivery_type\` text DEFAULT 'branch' NOT NULL,
  	\`city\` text NOT NULL,
  	\`destination\` text NOT NULL,
  	\`payment_method\` text DEFAULT 'iban' NOT NULL,
  	\`total_amount\` numeric,
  	\`comment\` text,
  	\`stock_released\` integer DEFAULT false,
  	\`telegram_chat_id\` text,
  	\`telegram_message_id\` numeric,
  	\`delivery_attempts\` numeric DEFAULT 0,
  	\`next_delivery_at\` numeric DEFAULT 0,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`INSERT INTO \`__new_orders\`("id", "order_number", "status", "ttn", "public_token", "request_key", "customer_last_name", "customer_first_name", "customer_phone", "customer_name", "delivery_type", "city", "destination", "payment_method", "total_amount", "comment", "stock_released", "telegram_chat_id", "telegram_message_id", "delivery_attempts", "next_delivery_at", "updated_at", "created_at") SELECT "id", "order_number", "status", "ttn", "public_token", "request_key", "customer_last_name", "customer_first_name", "customer_phone", "customer_name", "delivery_type", "city", "destination", "payment_method", "total_amount", "comment", "stock_released", "telegram_chat_id", "telegram_message_id", "delivery_attempts", "next_delivery_at", "updated_at", "created_at" FROM \`orders\`;`)
  await db.run(sql`DROP TABLE \`orders\`;`)
  await db.run(sql`ALTER TABLE \`__new_orders\` RENAME TO \`orders\`;`)
  await db.run(sql`CREATE UNIQUE INDEX \`orders_order_number_idx\` ON \`orders\` (\`order_number\`);`)
  await db.run(sql`CREATE INDEX \`orders_status_idx\` ON \`orders\` (\`status\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`orders_public_token_idx\` ON \`orders\` (\`public_token\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`orders_request_key_idx\` ON \`orders\` (\`request_key\`);`)
  await db.run(sql`CREATE INDEX \`orders_customer_phone_idx\` ON \`orders\` (\`customer_phone\`);`)
  await db.run(sql`CREATE INDEX \`orders_updated_at_idx\` ON \`orders\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`orders_created_at_idx\` ON \`orders\` (\`created_at\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_orders_items\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`product_sku\` text NOT NULL,
  	\`title\` text NOT NULL,
  	\`color\` text,
  	\`quantity\` numeric NOT NULL,
  	\`unit_price\` numeric NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`orders\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_orders_items\`("_order", "_parent_id", "id", "product_sku", "title", "color", "quantity", "unit_price") SELECT "_order", "_parent_id", "id", "product_sku", "title", "color", "quantity", "unit_price" FROM \`orders_items\`;`)
  await db.run(sql`DROP TABLE \`orders_items\`;`)
  await db.run(sql`ALTER TABLE \`__new_orders_items\` RENAME TO \`orders_items\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`orders_items_order_idx\` ON \`orders_items\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`orders_items_parent_id_idx\` ON \`orders_items\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`__new_orders\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order_number\` text NOT NULL,
  	\`status\` text DEFAULT 'new' NOT NULL,
  	\`ttn\` text,
  	\`public_token\` text NOT NULL,
  	\`request_key\` text,
  	\`customer_last_name\` text NOT NULL,
  	\`customer_first_name\` text NOT NULL,
  	\`customer_phone\` text NOT NULL,
  	\`customer_name\` text,
  	\`delivery_type\` text DEFAULT 'branch' NOT NULL,
  	\`city\` text NOT NULL,
  	\`destination\` text NOT NULL,
  	\`payment_method\` text DEFAULT 'iban' NOT NULL,
  	\`total_amount\` numeric NOT NULL,
  	\`comment\` text,
  	\`stock_released\` integer DEFAULT false,
  	\`telegram_chat_id\` text,
  	\`telegram_message_id\` numeric,
  	\`delivery_attempts\` numeric DEFAULT 0,
  	\`next_delivery_at\` numeric DEFAULT 0,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`INSERT INTO \`__new_orders\`("id", "order_number", "status", "ttn", "public_token", "request_key", "customer_last_name", "customer_first_name", "customer_phone", "customer_name", "delivery_type", "city", "destination", "payment_method", "total_amount", "comment", "stock_released", "telegram_chat_id", "telegram_message_id", "delivery_attempts", "next_delivery_at", "updated_at", "created_at") SELECT "id", "order_number", "status", "ttn", "public_token", "request_key", "customer_last_name", "customer_first_name", "customer_phone", "customer_name", "delivery_type", "city", "destination", "payment_method", "total_amount", "comment", "stock_released", "telegram_chat_id", "telegram_message_id", "delivery_attempts", "next_delivery_at", "updated_at", "created_at" FROM \`orders\`;`)
  await db.run(sql`DROP TABLE \`orders\`;`)
  await db.run(sql`ALTER TABLE \`__new_orders\` RENAME TO \`orders\`;`)
  await db.run(sql`CREATE UNIQUE INDEX \`orders_order_number_idx\` ON \`orders\` (\`order_number\`);`)
  await db.run(sql`CREATE INDEX \`orders_status_idx\` ON \`orders\` (\`status\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`orders_public_token_idx\` ON \`orders\` (\`public_token\`);`)
  await db.run(sql`CREATE UNIQUE INDEX \`orders_request_key_idx\` ON \`orders\` (\`request_key\`);`)
  await db.run(sql`CREATE INDEX \`orders_customer_phone_idx\` ON \`orders\` (\`customer_phone\`);`)
  await db.run(sql`CREATE INDEX \`orders_updated_at_idx\` ON \`orders\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`orders_created_at_idx\` ON \`orders\` (\`created_at\`);`)
}
