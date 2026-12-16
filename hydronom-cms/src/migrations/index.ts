import * as migration_20261215_084733_initial from './20261215_084733_initial';
import * as migration_20261215_165805_categories_tree from './20261215_165805_categories_tree';
import * as migration_20261216_152238_product_stock from './20261216_152238_product_stock';
import * as migration_20261216_194453_order_manual from './20261216_194453_order_manual';

export const migrations = [
  {
    up: migration_20261215_084733_initial.up,
    down: migration_20261215_084733_initial.down,
    name: '20261215_084733_initial',
  },
  {
    up: migration_20261215_165805_categories_tree.up,
    down: migration_20261215_165805_categories_tree.down,
    name: '20261215_165805_categories_tree',
  },
  {
    up: migration_20261216_152238_product_stock.up,
    down: migration_20261216_152238_product_stock.down,
    name: '20261216_152238_product_stock',
  },
  {
    up: migration_20261216_194453_order_manual.up,
    down: migration_20261216_194453_order_manual.down,
    name: '20261216_194453_order_manual'
  },
];
