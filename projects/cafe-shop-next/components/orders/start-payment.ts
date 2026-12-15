// 開始付款（004 plan §3.8）：結帳頁下單成功後、訂單明細頁的「前往付款」（005）共用同一個函式。
// 005 之前：只轉到訂單明細頁，讓客人在那裡看到訂單（AC-19 等 005 完成再做）。
// 005 會換成：POST /api/orders/{orderNo}/payments/ecpay → 用隱藏表單 POST 到綠界；失敗才轉到明細頁。
// 用整頁轉址（不是 router.push）：之後換成表單 POST 到綠界時，呼叫端的行為一樣都是「離開這一頁」。

export function orderHref(orderNo: string): string {
  return `/orders/${encodeURIComponent(orderNo)}`;
}

export async function startPayment(orderNo: string): Promise<void> {
  window.location.assign(orderHref(orderNo));
}
