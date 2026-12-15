import * as migration_20261215_084733_initial from './20261215_084733_initial';
import * as migration_20261215_165805_categories_tree from './20261215_165805_categories_tree';

export const migrations = [
  {
    up: migration_20261215_084733_initial.up,
    down: migration_20261215_084733_initial.down,
    name: '20261215_084733_initial',
  },
  {
    up: migration_20261215_165805_categories_tree.up,
    down: migration_20261215_165805_categories_tree.down,
    name: '20261215_165805_categories_tree'
  },
];
