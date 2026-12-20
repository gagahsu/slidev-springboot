// 005 T18 notify、result 讀 body 的上限（規格 v1.4 R3 ①、「通知的回應」表、§3 第 4 步；plan §2）。
// 這兩支不用登入，任何人都能打；讀 body 之前先限制大小，避免一直送幾 MB 的 body 吃掉記憶體和 CPU（T15-F1）。
// 超過上限時怎麼回應由 route 決定（notify：0|CheckMacValue Error；result：302 /orders），都不呼叫 service。

/** body 上限：16KB（16384 bytes）。真的通知只有一、兩 KB。用 UTF-8 位元組算，不是字數。 */
export const ECPAY_BODY_LIMIT = 16384;

/**
 * 讀 body，超過 limit 個位元組就回 null（不讀完）：
 * - `Content-Length` 寫的數字超過上限 → 不讀，直接 null；
 * - 沒寫或寫小了 → 邊讀邊算位元組，超過就取消讀取、回 null。
 * 沒超過才用 UTF-8 解成字串（跟 req.text() 一樣）。
 */
export async function readBodyLimited(req: Request, limit: number = ECPAY_BODY_LIMIT): Promise<string | null> {
  const declared = req.headers.get('content-length');
  if (declared !== null && /^\d+$/.test(declared.trim()) && Number(declared.trim()) > limit) {
    await req.body?.cancel().catch(() => {});
    return null;
  }
  if (!req.body) return '';

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8').decode(bytes);
}
