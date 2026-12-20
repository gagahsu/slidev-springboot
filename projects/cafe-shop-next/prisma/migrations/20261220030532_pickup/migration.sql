-- 004 v2.0 到店自取：訂單的取貨方式（004 R15、ADR-003；plan §8.2）。
-- 上半段由 `prisma migrate dev --create-only --name pickup` 產生，人工看過；最後的 CHECK 是手寫（Prisma schema 表達不了）。
-- 不改 init、admin_limits。舊訂單不搬資料：預設值 DELIVERY，跟上線前一樣（AC-30）。

-- CreateEnum
CREATE TYPE "FulfillmentMethod" AS ENUM ('DELIVERY', 'PICKUP');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "fulfillment_method" "FulfillmentMethod" NOT NULL DEFAULT 'DELIVERY';

-- 手寫：宅配一定要有地址（ADR-003）；自取的地址存空字串
ALTER TABLE "orders" ADD CONSTRAINT "orders_pickup_address_check"
  CHECK ("fulfillment_method" = 'PICKUP' OR "receiver_address" <> '');
