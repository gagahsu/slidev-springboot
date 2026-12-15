// 開始付款（004 plan §3.8；005 plan §3.3）：結帳頁下單成功後、訂單明細頁與結果頁的「前往付款」共用同一個函式。
// 1. POST /api/orders/{orderNo}/payments/ecpay（cookie 登入、同源 fetch 會帶 Origin，過得了 ADR-002 的 CSRF 檢查）
// 2. 成功 → 建一個 <form method="post" action={action}>，每個欄位一個 <input type="hidden">，值原封不動（不能自己先 encode），
//    form.submit() 整頁離開到綠界（/2862/：要用前端導轉，不要 iframe）。
// 3. 失敗（網路、401、404、409、503）→ 轉到訂單明細頁，讓客人在那裡再按「前往付款」或取消（004 plan §3.8）。
//    錯誤訊息放 sessionStorage 帶過去（PaymentNotice 讀出來顯示一次就刪），不放網址：網址上的文字誰都能編，
//    放在網址會變成「任何人都能讓這一頁顯示任意一句話」。
import type { AppResponse, CreatePaymentResult } from '@/lib/types';

/** 網路斷掉、回應不是 JSON 時顯示的訊息（規格沒有寫，畫面自己的；跟結帳頁同一句） */
const NETWORK_ERROR_MESSAGE = '連線失敗，請稍後再試';

export function orderHref(orderNo: string): string {
  return `/orders/${encodeURIComponent(orderNo)}`;
}

/** 付款失敗帶到明細頁的訊息，sessionStorage 的 key（每張訂單一個） */
export function paymentErrorKey(orderNo: string): string {
  return `payment-error:${orderNo}`;
}

export async function startPayment(orderNo: string): Promise<void> {
  let message = NETWORK_ERROR_MESSAGE;
  try {
    const res = await fetch(`/api/orders/${encodeURIComponent(orderNo)}/payments/ecpay`, {
      method: 'POST',
      credentials: 'same-origin',
    });
    const json = (await res.json().catch(() => null)) as AppResponse<CreatePaymentResult> | null;
    if (res.ok && json?.data) {
      submitToEcpay(json.data);
      return;
    }
    message = json?.message || NETWORK_ERROR_MESSAGE;
  } catch {
    // 網路錯誤：用預設訊息
  }
  try {
    sessionStorage.setItem(paymentErrorKey(orderNo), message);
  } catch {
    // 無痕模式等存不進去：一樣轉到明細頁，只是看不到訊息
  }
  window.location.assign(orderHref(orderNo));
}

function submitToEcpay({ action, fields }: CreatePaymentResult): void {
  const form = document.createElement('form');
  form.method = 'post';
  form.action = action;
  form.style.display = 'none';
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = String(value);
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}
