// 005 T18 lib/ecpay/body.ts：notify、result 的 body 上限 16KB（16384 bytes）（規格 v1.4 R3 ①、§3 第 4 步；plan §2）。
// 用位元組算、不是字數；Content-Length 超過就不讀；沒寫或寫小了就邊讀邊算，超過就停。
import { describe, expect, it } from 'vitest';
import { ECPAY_BODY_LIMIT, readBodyLimited } from '@/lib/ecpay/body';

const URL_ = 'http://localhost:3000/api/payments/ecpay/notify';

function req(body: BodyInit, headers: Record<string, string> = {}) {
  return new Request(URL_, { method: 'POST', headers, body, duplex: 'half' } as RequestInit);
}

/** 一個沒有 Content-Length 的串流 body：每次 pull 給一塊；pulls 記錄被讀了幾塊 */
function chunkedStream(chunk: Uint8Array, count: number) {
  const state = { pulls: 0 };
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (state.pulls >= count) {
        controller.close();
        return;
      }
      state.pulls += 1;
      controller.enqueue(chunk);
    },
  });
  return { stream, state };
}

describe('readBodyLimited', () => {
  it('R3 上限是 16384 bytes', () => {
    expect(ECPAY_BODY_LIMIT).toBe(16384);
  });

  it('R3 剛好 16384 bytes → 讀得到整個 body', async () => {
    const body = 'a'.repeat(16384);
    expect(await readBodyLimited(req(body))).toBe(body);
  });

  it('R3 16385 bytes（沒有 Content-Length 的串流）→ null', async () => {
    const { stream } = chunkedStream(new TextEncoder().encode('a'.repeat(16385)), 1);
    expect(await readBodyLimited(req(stream))).toBeNull();
  });

  it('R3 用 UTF-8 位元組算、不是字數：6000 個中文字（18000 bytes）→ null；5461 個中文字（16383 bytes）→ 讀得到', async () => {
    expect(await readBodyLimited(req('咖'.repeat(6000)))).toBeNull();
    const ok = '咖'.repeat(5461);
    expect(await readBodyLimited(req(ok))).toBe(ok);
  });

  it('R3 Content-Length 超過上限 → null，不讀 body', async () => {
    const { stream, state } = chunkedStream(new TextEncoder().encode('a'.repeat(1024)), 100);
    expect(await readBodyLimited(req(stream, { 'content-length': '102400' }))).toBeNull();
    expect(state.pulls).toBeLessThanOrEqual(1); // ReadableStream 建立時可能先 pull 一塊；不會讀完
  });

  it('R3 Content-Length 寫小了、實際超過 → 邊讀邊算，超過就停（不讀完）', async () => {
    const { stream, state } = chunkedStream(new TextEncoder().encode('a'.repeat(1024)), 1000);
    expect(await readBodyLimited(req(stream, { 'content-length': '10' }))).toBeNull();
    expect(state.pulls).toBeLessThan(1000);
  });

  it('R3 沒有 Content-Length、一直送 → 超過就停（不會一直讀）', async () => {
    const chunk = new TextEncoder().encode('a'.repeat(4096));
    let pulls = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        controller.enqueue(chunk);
      },
    });
    expect(await readBodyLimited(req(endless))).toBeNull();
    expect(pulls).toBeLessThan(10);
  });

  it('R3 一般大小的表單 → 原文；沒有 body → 空字串', async () => {
    expect(await readBodyLimited(req('MerchantID=3002607&RtnCode=1'))).toBe('MerchantID=3002607&RtnCode=1');
    expect(await readBodyLimited(new Request(URL_, { method: 'POST' }))).toBe('');
  });

  it('R3 中文字被切在兩塊之間也解得對', async () => {
    const bytes = new TextEncoder().encode('MerchantID=3002607&RtnMsg=交易成功');
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const b of bytes) controller.enqueue(new Uint8Array([b]));
        controller.close();
      },
    });
    expect(await readBodyLimited(req(stream))).toBe('MerchantID=3002607&RtnMsg=交易成功');
  });
});
