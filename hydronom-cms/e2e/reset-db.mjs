import { rmSync } from 'node:fs'

// Кожен запуск починається з порожньої тестової бази.
for (const suffix of ['', '-shm', '-wal']) rmSync(`data/e2e.db${suffix}`, { force: true })
