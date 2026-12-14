// T3 登入、註冊成功後去哪裡（規格 R11；plan §3.6）：只接受本站的路徑，避免 open redirect。
import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/safe-next';

describe('safeNext', () => {
  it('AC-27 本站路徑照回：/admin、/products?page=2', () => {
    expect(safeNext('/admin')).toBe('/admin');
    expect(safeNext('/products?page=2')).toBe('/products?page=2');
    expect(safeNext('/')).toBe('/');
  });

  it('AC-27 //evil.example、/\\evil.example、https://evil.example → /', () => {
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('/\\evil.example')).toBe('/');
    expect(safeNext('https://evil.example')).toBe('/');
  });

  it('AC-27 空字串、undefined、null、不是字串 → /', () => {
    expect(safeNext('')).toBe('/');
    expect(safeNext(undefined)).toBe('/');
    expect(safeNext(null)).toBe('/');
    expect(safeNext(['/admin'])).toBe('/');
    expect(safeNext('admin')).toBe('/');
  });
});
