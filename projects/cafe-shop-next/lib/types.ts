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
/** 後台訂單明細（006 T8、T9）。時間是台北本地時間 `yyyy-MM-ddTHH:mm:ss`，跟 004 的 OrderDetail 一樣 */
export type AdminOrderDetail = {
  orderNo: string;
  status: OrderStatus;
  statusLabel: OrderDetail['statusLabel'];
  itemsAmount: number;
  shippingFee: number;
  totalAmount: number;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  note: string | null;
  trackingNo: string | null;
  /** 已出貨後最後一次修改物流單號的時間（R4、AC-31）；沒改過是 null */
  trackingNoUpdatedAt: string | null;
  createdAt: string;
  paidAt: string | null;
  shippedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  items: OrderItem[];
  /** 所有付款紀錄，依建立時間（R6；006 T9） */
  payments: AdminPayment[];
  /** R6 的警告（(1)／(2) 在前、(3) 在後）；沒有是 [] */
  warnings: string[];
};
/** 後台訂單明細的一筆付款紀錄（R6：含綠界回傳的代碼與訊息、是否為模擬通知）；時間是台北本地時間 */
export type AdminPayment = {
  id: number;
  merchantTradeNo: string;
  amount: number;
  status: 'PENDING' | 'PAID' | 'FAILED';
  rtnCode: number | null;
  rtnMsg: string | null;
  simulatePaid: boolean;
  /** 綠界的付款時間；沒有是 null */
  paymentDate: string | null;
  createdAt: string;
};
/** 後台訂單列表的一列（006 R10）；createdAt 是台北本地時間 */
export type AdminOrderListItem = {
  orderNo: string;
  createdAt: string;
  receiverName: string;
  totalAmount: number;
  status: OrderStatus;
  statusLabel: OrderDetail['statusLabel'];
  /** R6 的任何一句警告成立 → 列表標 `需人工處理` */
  needsManualHandling: boolean;
};
/** 後台列表的一頁（page 從 0 開始，跟 ProductPage 一樣） */
export type AdminPage<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number };
/** 後台會員列表的一列（006 R10）：不含密碼；createdAt 是台北本地時間 */
export type AdminUserListItem = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  createdAt: string;
  /** 這位會員的訂單數（全部狀態） */
  orderCount: number;
};
/** 商品排行的一列（R7、R8）：件數、金額是同一批訂單的明細加總；名稱用商品目前的名稱 */
export type AdminProductRank = { productId: number; productName: string; quantity: number; amount: number };
/** 銷售報表（006 R7）；日期是台北的 `yyyy-MM-dd`，區間含頭含尾 */
export type SalesReport = {
  from: string;
  to: string;
  /** 營業額：付款時間在區間內的 PAID／SHIPPED／COMPLETED 訂單 total_amount 加總（含運費） */
  revenue: number;
  /** 同一批訂單的張數 */
  orderCount: number;
  /** 每日營業額：同一批訂單依台北的付款日分組（只列有營業額的日子），日期由舊到新 */
  daily: { date: string; revenue: number }[];
  /** 分類銷售額：同一批訂單的明細小計，依商品目前的分類加總（不含運費） */
  categories: { categoryId: number; categoryName: string; amount: number }[];
  /** 商品排行前 10 名 */
  topProducts: AdminProductRank[];
  /** 已付款後取消（R6 (1)）：付款時間在區間內、已取消的訂單；不算進營業額 */
  cancelledAfterPaid: { count: number; amount: number };
};
/** 營運摘要（006 R8） */
export type AdminDashboard = {
  /** 台北的今天 `yyyy-MM-dd` */
  today: string;
  todayRevenue: number;
  todayOrderCount: number;
  /** 目前 PAID 的訂單張數 */
  pendingShipment: number;
  /** 今天和前 6 天的營業額 */
  last7DaysRevenue: number;
  /** 今天和前 29 天的熱銷前 5 名（排法同 R7 商品排行） */
  top5: AdminProductRank[];
};
