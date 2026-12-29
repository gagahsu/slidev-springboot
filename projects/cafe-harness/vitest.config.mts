import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    include: ['tests/**/*.test.ts'],
    env: { CAFE_DB: ':memory:', STAFF_PIN: '2468' }, // 測試不碰真的資料庫檔
  },
})
