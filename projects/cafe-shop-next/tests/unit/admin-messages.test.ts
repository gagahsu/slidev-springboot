// 006 T19 lib/admin/messages.ts：到店自取的 8 句訊息（規格 006 v3.0 的 6 句、v3.1 的 2 句）。
// 預期值照規格錯誤訊息表，一字不差。
import { describe, expect, it } from 'vitest';
import { ADMIN_MESSAGES as M } from '@/lib/admin/messages';

describe('後台訊息：到店自取（規格 v3.0／v3.1 錯誤訊息表）', () => {
  it('AC-43 自取訂單按出貨、改物流單號', () => {
    expect(M.shipIsPickup).toBe('到店自取的訂單不用出貨');
    expect(M.trackingIsPickup).toBe('到店自取的訂單沒有物流單號');
  });

  it('AC-40 宅配訂單按「可以取貨了」、不是 PAID 的自取訂單按「可以取貨了」', () => {
    expect(M.readyNotPickup).toBe('只有到店自取的訂單可以通知取貨');
    expect(M.readyNotPaid).toBe('只有已付款的訂單可以通知取貨');
  });

  it('AC-42 不是 SHIPPED 的自取訂單按「已取貨」', () => {
    expect(M.pickedUpNotReady).toBe('只有可取貨的訂單可以標記已取貨');
  });

  it('AC-45 自取訂單取消的狀態不對；宅配那句不變', () => {
    expect(M.cancelNotAllowedPickup).toBe('只有待付款、已付款或可取貨的訂單可以取消');
    expect(M.cancelNotAllowed).toBe('只有待付款或已付款的訂單可以取消');
  });

  it('AC-50 自取訂單按「完成」、宅配訂單按「已取貨」（v3.1）', () => {
    expect(M.completeIsPickup).toBe('到店自取的訂單請按「已取貨」');
    expect(M.pickedUpNotPickup).toBe('只有到店自取的訂單可以標記已取貨');
  });
});
