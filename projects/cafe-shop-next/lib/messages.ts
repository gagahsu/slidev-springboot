// 跨功能共用的訊息（003 plan §3.6，2026-12-15 決定）。
// 這個檔案不 import 任何東西：lib/cart/rules.ts（伺服器與瀏覽器共用的純函式）也能引用。
export const COMMON_MESSAGES = {
  /** 001 R8a、003 錯誤訊息表：請求格式不對、數量不是整數或沒給 */
  badRequest: '資料格式不正確',
  /** 001 R8：需要登入卻沒登入；003 購物車頁收到 401 時畫面也顯示這句（plan §6 Q10） */
  unauthorized: '請先登入',
  /** 001 R8：登入了但權限不夠；006 後台 action 沒登入或不是 ADMIN 也回這句（lib/auth.ts 的 FORBIDDEN_MESSAGE） */
  forbidden: '沒有權限',
} as const;
