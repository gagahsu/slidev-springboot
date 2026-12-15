// 005 T4 送綠界的表單欄位（規格 R1、R6、R13；plan §3.3，/2862/ 產生訂單、/2866/ 信用卡一次付清）。
// 純函式：設定（含金鑰）由呼叫端傳入。不帶 NeedExtraPaidInfo（通知不會有卡號相關欄位，S12）、不帶 ClientBackURL。
import { computeCheckMacValue, type EcpayParams } from '@/lib/ecpay/checkmac';
import type { EcpayConfig } from '@/lib/ecpay/config';
import { buildItemName, type ItemNameItem } from '@/lib/ecpay/item-name';

export type CheckoutFieldsInput = {
  merchantTradeNo: string;
  totalAmount: number;
  /** MerchantTradeDate：付款紀錄的建立時間 */
  tradeDate: Date;
  items: ItemNameItem[];
};

const TRADE_DESC = '轉角咖啡線上商店';

const TAIPEI = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Taipei',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** Date → 台北時間 `yyyy/MM/dd HH:mm:ss`（T-Q9：推定綠界用台灣時間，T16 確認）。 */
function toTradeDate(d: Date): string {
  // sv-SE → 2026-12-15 00:05:09
  return TAIPEI.format(d).replace(/-/g, '/');
}

export function buildCheckoutFields(
  config: Pick<EcpayConfig, 'merchantId' | 'hashKey' | 'hashIV' | 'publicBaseUrl'>,
  input: CheckoutFieldsInput,
): EcpayParams {
  const fields: EcpayParams = {
    MerchantID: config.merchantId,
    MerchantTradeNo: input.merchantTradeNo,
    MerchantTradeDate: toTradeDate(input.tradeDate),
    PaymentType: 'aio',
    TotalAmount: String(input.totalAmount),
    TradeDesc: TRADE_DESC,
    ItemName: buildItemName(input.items),
    ReturnURL: `${config.publicBaseUrl}/api/payments/ecpay/notify`,
    OrderResultURL: `${config.publicBaseUrl}/api/payments/ecpay/result`,
    ChoosePayment: 'Credit',
    EncryptType: '1',
    UnionPay: '2',
  };
  return { ...fields, CheckMacValue: computeCheckMacValue(fields, config.hashKey, config.hashIV) };
}
