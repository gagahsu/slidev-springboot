// 資料庫測試一律連「測試資料庫」，不碰開發用的資料。
import 'dotenv/config';

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('請在 .env 設定 TEST_DATABASE_URL（測試會清空這個資料庫）');
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
