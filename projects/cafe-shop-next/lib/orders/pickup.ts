// 到店自取的取貨資訊與金額（004 規格 §5「取貨資訊」v2.0、R2 v2.0；plan §8.5）。
// 純函式、只有型別 import：伺服器（createOrder）和結帳頁的畫面（Client Component）共用同一份規則。
import type { FulfillmentMethod } from '@/lib/generated/prisma/enums';

// 結帳頁（選到店自取時）和自取訂單的明細頁共用，文字跟規格一字不差，不要在畫面上另外寫。
export const PICKUP_INFO = [
  '到店自取地址：台北市中正區轉角街 8 號',
  '營業時間：週二到週日 10:00–19:00，週一公休',
  '付款後請等訂單顯示「可取貨」再來，可取貨後保留 7 天。',
  '取貨時請告訴店員訂單編號和手機末三碼，誰來拿都可以。',
] as const;

// 訂單明細頁「取貨方式」的中文（規格 §5 自取訂單的明細頁）。
export const FULFILLMENT_LABELS: Record<FulfillmentMethod, string> = {
  DELIVERY: '宅配',
  PICKUP: '到店自取',
};

export type OrderTotals = { itemsAmount: number; shippingFee: number; totalAmount: number };

/**
 * 依取貨方式決定運費、總額（R2 v2.0）。`delivery` 是照 003 R5（`calcTotals`）算好的宅配金額。
 * 宅配：照 `delivery` 不變；到店自取：運費 0、總額 = 小計。
 */
export function totalsFor(delivery: OrderTotals, method: FulfillmentMethod): OrderTotals {
  const { itemsAmount } = delivery;
  if (method === 'PICKUP') return { itemsAmount, shippingFee: 0, totalAmount: itemsAmount };
  return { itemsAmount, shippingFee: delivery.shippingFee, totalAmount: delivery.totalAmount };
}
