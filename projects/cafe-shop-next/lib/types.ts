// 回給前端的型別：一律從 openapi.yaml 產生的型別取（npm run contract:types），不直接回 Prisma 的 model。
import type { components, paths } from './contract/openapi';

type Schemas = components['schemas'];

/** { code, message, data }；data 成功時是資料，錯誤時是 null */
export type AppResponse<T = unknown> = Omit<Schemas['AppResponse'], 'data'> & { data: T | null };

export type Category = Schemas['Category'];
export type ProductListItem = Schemas['ProductListItem'];
export type ProductPage = Schemas['ProductPage'];
export type ProductDetail = Schemas['ProductDetail'];
export type Variant = Schemas['Variant'];

// 001-auth
export type Login = Schemas['Login'];
export type RegisterRequest = Schemas['RegisterRequest'];
export type LoginRequest = Schemas['LoginRequest'];
/** 目前登入的人（角色以資料庫為準）；不含 passwordHash、email 等其他欄位 */
export type SessionUser = { id: number; name: string; role: Login['role'] };

// 003-cart（契約 1.4.0）
export type Cart = Schemas['Cart'];
export type CartItem = Schemas['CartItem'];
export type CartItemRequest = Schemas['CartItemRequest'];

// 004-orders（契約 1.5.0）；OrderDetail.lastPaymentStatus 是 005-ecpay R11（契約 1.6.0）
export type CheckoutRequest = Schemas['CheckoutRequest'];
export type OrderStatus = Schemas['OrderStatus'];
export type OrderSummary = Schemas['OrderSummary'];
export type OrderItem = Schemas['OrderItem'];
export type OrderDetail = Schemas['OrderDetail'];
/** 最新一筆付款的狀態；沒有付款紀錄是 null（005 R11） */
export type LastPaymentStatus = OrderDetail['lastPaymentStatus'];
// 005-ecpay（契約 1.6.0）
/** POST /api/orders/{orderNo}/payments/ecpay 的 data：前端用隱藏表單把 fields 原封不動 POST 到 action */
export type CreatePaymentResult = NonNullable<
  paths['/api/orders/{orderNo}/payments/ecpay']['post']['responses'][200]['content']['application/json']['data']
>;
/** GET /api/cron/expire-orders 的 data（契約寫在路徑上，沒有獨立的 schema） */
export type ExpireOrdersResult = NonNullable<
  paths['/api/cron/expire-orders']['get']['responses'][200]['content']['application/json']['data']
>;

// 006-admin：後台不進 openapi.yaml（規格 006 開頭），型別在這裡手寫；action 只回這些明確的型別，不回 Prisma 的 model（plan §3.7.2）
export type ProductStatus = ProductDetail['status'];
/** 後台商品列表的一列（含下架的商品） */
export type AdminProductListItem = {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  status: ProductStatus;
  /** 起始價（002 R4） */
  minPrice: number;
  /** 沒被刪除的規格數 */
  variantCount: number;
  /** 沒被刪除的規格的庫存加總 */
  totalStock: number;
  imageUrl: string | null;
};
/** 後台編輯頁的規格（只列沒被刪除的） */
export type AdminVariant = { id: number; name: string; sku: string; price: number; stock: number; sortOrder: number };
/** 後台編輯頁的商品 */
export type AdminProduct = {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  description: string | null;
  status: ProductStatus;
  minPrice: number;
  imageUrl: string | null;
  variants: AdminVariant[];
};
