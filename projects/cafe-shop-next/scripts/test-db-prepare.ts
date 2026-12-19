// npm run test:db:prepare：對「測試資料庫」（TEST_DATABASE_URL）跑 prisma migrate deploy。
// prisma.config.ts 讀 DATABASE_URL，所以這裡把它換成測試資料庫再呼叫 prisma。
import 'dotenv/config';
import { spawnSync } from 'node:child_process';

const url = process.env.TEST_DATABASE_URL;
if (!url) {
  console.error('請在 .env 設定 TEST_DATABASE_URL（測試會清空這個資料庫）');
  process.exit(1);
}

const result = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
  env: { ...process.env, DATABASE_URL: url },
});
process.exit(result.status ?? 1);
