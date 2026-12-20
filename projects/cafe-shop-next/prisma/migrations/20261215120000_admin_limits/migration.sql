-- 006 管理後台：欄位上限、價格 CHECK、物流單號修改時間（006 規格 R2d、R4；plan §3.9）。
-- 上半段由 `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` 產生，人工看過；
-- 最後的 CHECK 是手寫（Prisma schema 表達不了）。不改 init migration。
-- 正式資料庫還沒上線，沒有舊資料要搬；seed 的名稱、貨號都在上限以內，價格都大於 0。

-- AlterTable
ALTER TABLE "categories" ALTER COLUMN "name" SET DATA TYPE VARCHAR(20);

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "tracking_no_updated_at" TIMESTAMPTZ(3),
ALTER COLUMN "tracking_no" SET DATA TYPE VARCHAR(30),
ALTER COLUMN "cancel_reason" SET DATA TYPE VARCHAR(150);

-- AlterTable
ALTER TABLE "product_variants" ALTER COLUMN "name" SET DATA TYPE VARCHAR(30),
ALTER COLUMN "sku" SET DATA TYPE VARCHAR(30);

-- AlterTable
ALTER TABLE "products" ALTER COLUMN "name" SET DATA TYPE VARCHAR(50);

-- 手寫：價格 1～100,000（006 R2d）。資料庫只擋「> 0」當最後一道防線，上限由 lib/validation/admin.ts 檢查。
-- 原本 init 的 CHECK (price >= 0) 換成 > 0（同一個名稱，免得兩條 CHECK 並存）。
-- 庫存不加上限的 CHECK：取消訂單加回庫存可能超過 9,999，資料庫擋下來會讓取消失敗（plan §3.9）。
ALTER TABLE "product_variants" DROP CONSTRAINT "product_variants_price_check";
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_price_check" CHECK ("price" > 0);
