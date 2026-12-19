// 資料庫測試共用：清空測試資料庫（setup.ts 已經把 DATABASE_URL 換成 TEST_DATABASE_URL）。
// 每個測試檔在 beforeEach 呼叫 resetDb()，自己建資料，不依賴 seed。
import { afterAll } from 'vitest';
import { prisma } from '@/lib/db';

export { prisma };

/** 清空 public schema 底下所有資料表（不含 _prisma_migrations），id 從 1 重新開始 */
export async function resetDb(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url || url !== process.env.TEST_DATABASE_URL) {
    throw new Error('resetDb 只能對 TEST_DATABASE_URL 執行');
  }
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (rows.length === 0) return;
  const tables = rows.map((r) => `"public"."${r.tablename.replace(/"/g, '""')}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
}

afterAll(async () => {
  await prisma.$disconnect();
});
