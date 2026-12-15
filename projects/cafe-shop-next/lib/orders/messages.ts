// 訂單的錯誤訊息（004 規格錯誤訊息表的 11 句；plan §2、§3.6）。
// 只 import lib/messages.ts：伺服器（service、validation）和畫面（結帳表單）共用同一份字串。
import { COMMON_MESSAGES } from '@/lib/messages';

export const ORDER_MESSAGES = {
  /** 400，AC-01 */
  cartEmpty: '購物車是空的',
  /** 400，R4、AC-13（規格已刪除也用這句） */
  offShelf: (productName: string) => `${productName} 已下架，請從購物車移除`,
  /** 409，R4、R5、AC-04、AC-05、AC-14 */
  stockShort: (productName: string, variantName: string) => `${productName} ${variantName} 庫存不足`,
  /** 409，R7、AC-08 */
  cancelNotPending: '只有待付款的訂單可以取消',
  /** 404，R9、AC-09 */
  notFound: '找不到這張訂單',
  /** 400，AC-12 */
  phoneInvalid: '手機格式不正確',
  /** 400，AC-15 */
  nameRequired: '請填寫收件人姓名',
  nameTooLong: '收件人姓名最多 20 字',
  addressRequired: '請填寫收件地址',
  addressTooLong: '收件地址最多 200 字',
  noteTooLong: '備註最多 200 字',
  /** 型別不對、body 不是物件 */
  badRequest: COMMON_MESSAGES.badRequest,
} as const;
