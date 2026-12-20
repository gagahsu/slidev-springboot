// 後台的訊息（規格 006 v2.0 錯誤訊息表與 R9；v3.0／v3.1 到店自取；plan §2、§12.5）。一字不差，不要改字。
// 沒有權限、找不到這張訂單、資料格式不正確引用既有的常數，免得兩邊寫的不一樣。
// 只 import 純字串的訊息檔（不 import lib/auth）：畫面（client component，例如 T7 的圖片上傳）也能引用。
import { COMMON_MESSAGES } from '@/lib/messages';
import { ORDER_MESSAGES } from '@/lib/orders/messages';

export const ADMIN_MESSAGES = {
  /** 403，沒登入、不是 ADMIN（001-auth R8；跟 lib/auth.ts 的 FORBIDDEN_MESSAGE 是同一個常數） */
  forbidden: COMMON_MESSAGES.forbidden,
  /** 400，欄位型別不對、改已有規格的貨號、送來的規格不屬於這個商品、含 NUL 字元（001-auth R8a） */
  badRequest: COMMON_MESSAGES.badRequest,

  // ── 商品與規格（R2、R2a、R2b、R2d） ──
  /** 409，貨號重複（含已刪除的規格、同一次送出的清單裡自己重複） */
  skuTaken: (sku: string) => `貨號 ${sku} 已經用過了`,
  /** 400 */
  variantsRequired: '每個商品至少要有一個規格',
  /** 409，改庫存時數字已經變動（R2b） */
  stockChanged: (current: number) => `庫存已經變動（目前 ${current} 包），請重新整理後再改`,
  productNameRequired: '請填寫商品名稱',
  productNameTooLong: '商品名稱最多 50 字',
  descriptionTooLong: '商品描述最多 2000 字',
  variantNameRequired: '請填寫規格名稱',
  variantNameTooLong: '規格名稱最多 30 字',
  priceInvalid: '價格要是 1 到 100,000 的整數',
  stockInvalid: '庫存要是 0 到 9,999 的整數',
  skuInvalid: '貨號要是 1 到 30 個英文、數字或「-」',
  categoryRequired: '請選擇分類',

  // ── 分類（R2c） ──
  categoryNameTaken: '分類名稱已經存在',
  categoryHasProducts: '這個分類底下還有商品，不能刪除',
  categoryNameRequired: '請填寫分類名稱',
  categoryNameTooLong: '分類名稱最多 20 字',

  // ── 圖片（R3） ──
  imageTooLarge: '圖片不能超過 2 MB',
  imageTypeInvalid: '圖片只能是 jpg、png 或 webp',
  /** 畫面顯示：上傳或儲存時連線失敗、網站剛更新過 */
  uploadFailed: '上傳失敗，請重新整理後再試',

  // ── 訂單（R4、R5） ──
  trackingNoRequired: '請填寫物流單號',
  trackingNoInvalid: '物流單號要是 1 到 30 個英文、數字或「-」',
  shipNotPaid: '只有已付款的訂單可以出貨',
  completeNotShipped: '只有已出貨的訂單可以完成',
  trackingNotShipped: '只有已出貨的訂單可以修改物流單號',
  cancelReasonRequired: '請填寫取消原因',
  cancelReasonTooLong: '取消原因最多 100 字',
  cancelNotAllowed: '只有待付款或已付款的訂單可以取消',
  /** R5：已付款的訂單取消原因後面加這句（客人看得到） */
  paidCancelSuffix: '（已付款，我們會盡快退款給您）',

  // ── 到店自取（R4a、R5；規格 v3.0 的 6 句、v3.1 的 2 句；plan §12.2、§12.5） ──
  /** 409，自取訂單按出貨 */
  shipIsPickup: '到店自取的訂單不用出貨',
  /** 409，自取訂單改物流單號 */
  trackingIsPickup: '到店自取的訂單沒有物流單號',
  /** 409，宅配訂單按「可以取貨了」 */
  readyNotPickup: '只有到店自取的訂單可以通知取貨',
  /** 409，不是 PAID 的自取訂單按「可以取貨了」 */
  readyNotPaid: '只有已付款的訂單可以通知取貨',
  /** 409，不是 SHIPPED 的自取訂單按「已取貨」 */
  pickedUpNotReady: '只有可取貨的訂單可以標記已取貨',
  /** 409，不是 PENDING_PAYMENT、PAID、SHIPPED 的自取訂單按取消（宅配用 cancelNotAllowed） */
  cancelNotAllowedPickup: '只有待付款、已付款或可取貨的訂單可以取消',
  /** 409，自取訂單按宅配的「完成」（v3.1） */
  completeIsPickup: '到店自取的訂單請按「已取貨」',
  /** 409，宅配訂單按「已取貨」（v3.1） */
  pickedUpNotPickup: '只有到店自取的訂單可以標記已取貨',

  // ── 列表（R6、R10） ──
  needsManualHandling: '需人工處理',

  // ── 報表（R7） ──
  dateRangeInvalid: '日期區間不正確',
  dateRangeTooLong: '日期區間最多 366 天',

  // ── 找不到（404） ──
  productNotFound: '找不到這個商品',
  categoryNotFound: '找不到這個分類',
  orderNotFound: ORDER_MESSAGES.notFound,
  paymentNotFound: '找不到這筆付款',

  // ── 向綠界查詢（R9） ──
  queryMacError: '查詢結果驗證失敗',
  queryRejected: '綠界目前不能查詢，請 30 分鐘後再試',
  queryNetworkError: '查詢失敗，請稍後再試',
  queryUnrecognized: '查詢結果無法辨識，請到綠界後台查看',
  queryNotFoundAtEcpay: '綠界查無這筆付款，請到綠界後台確認',
  queryAmountMismatch: '查詢結果的金額跟付款紀錄不同，不能更新',
  queryAlreadyPaid: '這筆付款已經是已付款，不用更新',
} as const;
