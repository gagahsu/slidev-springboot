// 資料庫測試一律連「測試資料庫」，不碰開發用的資料。
import 'dotenv/config';
import { TEST_ECPAY_ENV } from '../helpers/ecpay';

// 綠界設定一律用官方公開的測試商店（3002607），不讀 .env 的值：測試結果不受個人設定影響（005 plan §5.3）。
// 金鑰是綠界文件公開的測試資料，不是本專案的密鑰（T-Q8）。
Object.assign(process.env, TEST_ECPAY_ENV);

if (!process.env.TEST_DATABASE_URL) {
  throw new Error('請在 .env 設定 TEST_DATABASE_URL（測試會清空這個資料庫）');
}
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

// 沒設 JWT_SECRET 時給測試用的值（≥ 32 bytes；不是真的密鑰）
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'test-only-jwt-secret-not-for-production-0123456789';
}
