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
