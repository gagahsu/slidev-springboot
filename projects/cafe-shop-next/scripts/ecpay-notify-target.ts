// 005 T13 開發用模擬付款通知指令的安全檢查（規格 R14、AC-21；plan §5.2 方式 A）。
// 純函式，從 scripts/ecpay-notify.ts 拆出來（跟 prisma/seed-password.ts 一樣），單元測試 import 時不會連資料庫。

/** 綠界公開的測試商店代號（https://developers.ecpay.com.tw/2856/）。 */
export const ECPAY_TEST_MERCHANT_ID = '3002607';

/** 只允許打本機（plan §5.2：主機是 localhost／127.0.0.1）。 */
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

export type NotifyTargetCheck = { ok: true } | { ok: false; reason: string };

/** 目標網址的主機是 localhost／127.0.0.1、而且商店代號是綠界測試商店，才允許送出。 */
export function checkNotifyTarget(url: string, merchantId: string | undefined): NotifyTargetCheck {
  let target: URL;
  try {
    target = new URL(url);
  } catch {
    return { ok: false, reason: `目標不是網址：${url}` };
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return { ok: false, reason: `目標不是 http/https 網址：${url}` };
  }
  if (!LOCAL_HOSTS.has(target.hostname)) {
    return { ok: false, reason: `目標不是本機（只能是 localhost 或 127.0.0.1）：${target.hostname}` };
  }
  if (merchantId !== ECPAY_TEST_MERCHANT_ID) {
    // 不印設定的值，只說要什麼
    return { ok: false, reason: `ECPAY_MERCHANT_ID 不是綠界測試商店 ${ECPAY_TEST_MERCHANT_ID}` };
  }
  return { ok: true };
}
