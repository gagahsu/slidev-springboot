// 004 T13 lib/orders/pickup.ts：取貨資訊的文字（規格 §5「取貨資訊」v2.0；plan §8.5）。
import { describe, expect, it } from 'vitest';
import { PICKUP_INFO } from '@/lib/orders/pickup';

describe('PICKUP_INFO', () => {
  it('AC-28、AC-29 取貨資訊跟規格的 4 行一字不差', () => {
    expect(PICKUP_INFO).toEqual([
      '到店自取地址：台北市中正區轉角街 8 號',
      '營業時間：週二到週日 10:00–19:00，週一公休',
      '付款後請等訂單顯示「可取貨」再來，可取貨後保留 7 天。',
      '取貨時請告訴店員訂單編號和手機末三碼，誰來拿都可以。',
    ]);
  });
});
