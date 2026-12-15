// 005 付款的訊息（規格「錯誤訊息」表、R11、R12、R15；plan §2）。
// 只 import 訊息檔：伺服器（service、route）和畫面（結果頁、付款按鈕）共用同一份字串。
import { ORDER_MESSAGES } from '@/lib/orders/messages';

export const PAYMENT_MESSAGES = {
  /** 409，R10、AC-10：訂單已付款、已出貨、已完成 */
  alreadyPaid: '這張訂單已經付款',
  /** 409，R10、AC-10：訂單已取消 */
  orderCancelled: '這張訂單已取消，請重新下單',
  /** 409，R7、AC-11：下單超過 30 分鐘（當場取消） */
  expired: '已超過付款期限，訂單已取消，請重新下單',
  /** 404，R10、AC-16（004-orders R9） */
  notFound: ORDER_MESSAGES.notFound,
  /** 404，006 R9（錯誤訊息表）：照查詢結果更新時找不到付款紀錄 */
  paymentNotFound: '找不到這筆付款',
  /** 503，R15、AC-20（004-orders R14） */
  checkoutClosed: '線上購物即將開放',

  /** R11 結果頁：訂單已付款 */
  resultPaid: '付款成功',
  /** R11 結果頁：訂單待付款、最新一筆付款 FAILED */
  resultFailed: '付款沒有成功，可以再付一次',
  /** R11 結果頁：訂單待付款、最新一筆付款 PENDING */
  resultPending: '付款確認中，請稍候',
  /** R11 結果頁：重讀 30 秒後還是確認中 */
  resultTimeout: '還沒收到付款結果。如果已經付款，幾分鐘內會更新；也可以稍後到我的訂單查看',

  /** R12、AC-22：「前往付款」下方的提示 */
  inAppBrowserHint: '如果在 LINE 或 Facebook 裡開啟，請改用 Safari 或 Chrome 付款',
} as const;

/** 向綠界查詢、照查詢結果更新（006-admin R9；005 plan §3.5；006 plan §3.4.5 的結果種類 → 訊息） */
export const QUERY_MESSAGES = {
  /** 006 R9、AC-26：查詢結果的檢查碼不對 */
  mac_error: '查詢結果驗證失敗',
  /** 006 R9、AC-29：綠界拒絕查詢（付款後太早查，HTTP 403） */
  rejected: '綠界目前不能查詢，請 30 分鐘後再試',
  /** 006 R9、AC-29：網路錯誤、逾時、綠界沒回應 */
  network_error: '查詢失敗，請稍後再試',
  /** 006 R9、AC-29：回應格式看不懂、付款狀態不是三種之一 */
  unrecognized: '查詢結果無法辨識，請到綠界後台查看',
  /** 006 R9、AC-10：已付款但金額跟付款紀錄不同 */
  amount_mismatch: '查詢結果的金額跟付款紀錄不同，不能更新',
} as const;
