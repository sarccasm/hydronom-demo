import * as migration_20261215_084733_initial from './20261215_084733_initial';

export const migrations = [
  {
    up: migration_20261215_084733_initial.up,
    down: migration_20261215_084733_initial.down,
    name: '20261215_084733_initial'
  },
];
