// 005 T13 開發用模擬付款通知指令只能打本機的綠界測試商店（規格 R14、AC-21）。
// 3002607 是綠界文件公開的測試商店代號（https://developers.ecpay.com.tw/2856/），不是本專案的密鑰。
import { describe, expect, it } from 'vitest';
import { checkNotifyTarget } from '../../scripts/ecpay-notify-target';

describe('checkNotifyTarget', () => {
  it('AC-21 目標是 https://example.com/... → 拒絕', () => {
    const r = checkNotifyTarget('https://example.com/api/payments/ecpay/notify', '3002607');
    expect(r.ok).toBe(false);
  });

  it('AC-21 目標是 Quick Tunnel 的網址 → 拒絕', () => {
    expect(checkNotifyTarget('https://abc-def.trycloudflare.com', '3002607').ok).toBe(false);
  });

  it('AC-21 主機名稱只是開頭像 localhost（localhost.example.com）→ 拒絕', () => {
    expect(checkNotifyTarget('http://localhost.example.com:3000', '3002607').ok).toBe(false);
  });

  it('AC-21 不是網址 → 拒絕', () => {
    expect(checkNotifyTarget('localhost:3000', '3002607').ok).toBe(false);
    expect(checkNotifyTarget('', '3002607').ok).toBe(false);
  });

  it('AC-21 http://localhost:3000 + 商店代號不是 3002607 → 拒絕', () => {
    const r = checkNotifyTarget('http://localhost:3000', '2000132');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('3002607');
  });

  it('AC-21 商店代號沒設 → 拒絕', () => {
    expect(checkNotifyTarget('http://localhost:3000', undefined).ok).toBe(false);
  });

  it('AC-21 http://localhost:3000 + 3002607 → 允許', () => {
    expect(checkNotifyTarget('http://localhost:3000', '3002607')).toEqual({ ok: true });
  });

  it('AC-21 http://127.0.0.1:3000 + 3002607 → 允許', () => {
    expect(checkNotifyTarget('http://127.0.0.1:3000', '3002607')).toEqual({ ok: true });
  });

  it('AC-21 完整的 notify 網址 http://localhost:3000/api/payments/ecpay/notify + 3002607 → 允許', () => {
    expect(checkNotifyTarget('http://localhost:3000/api/payments/ecpay/notify', '3002607')).toEqual({ ok: true });
  });
});
