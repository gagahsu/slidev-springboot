// T14（審查 F5）：seed 的管理員密碼檢查。決定見 specs/001-auth/tasks.md「已決定（2026-12-15，T14 開工前）」。
import { describe, expect, it } from 'vitest';
import { isProductionEnv, seedAdminPassword, seedDemoUser } from '@/prisma/seed-password';

const STRONG = 'CornerCafe2026';
const WEAK_MESSAGE = '正式環境的 SEED_ADMIN_PASSWORD 至少要 12 個字元，而且要有英文字母和數字';

describe('seed 管理員密碼', () => {
  it('S5 NODE_ENV 或 VERCEL_ENV 任一是 production 就算正式環境', () => {
    expect(isProductionEnv({ NODE_ENV: 'production' })).toBe(true);
    expect(isProductionEnv({ VERCEL_ENV: 'production' })).toBe(true);
    expect(isProductionEnv({ NODE_ENV: 'development', VERCEL_ENV: 'production' })).toBe(true);
    expect(isProductionEnv({ NODE_ENV: 'development', VERCEL_ENV: 'preview' })).toBe(false);
    expect(isProductionEnv({})).toBe(false);
  });

  it('S5 空值或只有空白在任何環境都拒絕', () => {
    for (const env of [{}, { NODE_ENV: 'production' }]) {
      expect(() => seedAdminPassword({ ...env })).toThrow('請在 .env 設定 SEED_ADMIN_PASSWORD');
      expect(() => seedAdminPassword({ ...env, SEED_ADMIN_PASSWORD: '' })).toThrow(
        '請在 .env 設定 SEED_ADMIN_PASSWORD',
      );
      expect(() => seedAdminPassword({ ...env, SEED_ADMIN_PASSWORD: '   ' })).toThrow(
        '請在 .env 設定 SEED_ADMIN_PASSWORD',
      );
    }
  });

  it('S5 舊範例值 Admin1234 在任何環境都拒絕', () => {
    for (const env of [{}, { NODE_ENV: 'development' }, { NODE_ENV: 'production' }]) {
      expect(() => seedAdminPassword({ ...env, SEED_ADMIN_PASSWORD: 'Admin1234' })).toThrow(
        'SEED_ADMIN_PASSWORD 不能用範例值 Admin1234',
      );
      expect(() => seedAdminPassword({ ...env, SEED_ADMIN_PASSWORD: ' Admin1234 ' })).toThrow(
        'SEED_ADMIN_PASSWORD 不能用範例值 Admin1234',
      );
    }
  });

  it('S5 正式環境：少於 12 字元、只有英文、只有數字都拒絕', () => {
    for (const env of [{ NODE_ENV: 'production' }, { VERCEL_ENV: 'production' }]) {
      for (const weak of ['Abcdefgh123', 'abcdefghijkl', '123456789012', '！！！！！！！！！！！！']) {
        expect(() => seedAdminPassword({ ...env, SEED_ADMIN_PASSWORD: weak })).toThrow(WEAK_MESSAGE);
      }
    }
  });

  it('S5 正式環境：12 字元以上、有英文和數字就通過（去掉前後空白）', () => {
    expect(seedAdminPassword({ NODE_ENV: 'production', SEED_ADMIN_PASSWORD: 'abcdefghijk1' })).toBe('abcdefghijk1');
    expect(seedAdminPassword({ VERCEL_ENV: 'production', SEED_ADMIN_PASSWORD: ` ${STRONG} ` })).toBe(STRONG);
  });

  it('S5 開發環境：弱密碼照舊可以用（只擋空值和 Admin1234）', () => {
    expect(seedAdminPassword({ NODE_ENV: 'development', SEED_ADMIN_PASSWORD: 'dev12345' })).toBe('dev12345');
    expect(seedAdminPassword({ SEED_ADMIN_PASSWORD: 'x' })).toBe('x');
  });
});

describe('seed 示範會員', () => {
  const demo = { SEED_USER_EMAIL: 'user@cornercafe.test', SEED_USER_PASSWORD: 'User1234' };

  it('S5 正式環境不建立示範會員（就算有設定）', () => {
    expect(seedDemoUser({ ...demo, NODE_ENV: 'production' })).toBeNull();
    expect(seedDemoUser({ ...demo, VERCEL_ENV: 'production' })).toBeNull();
  });

  it('S5 開發環境：有設定就建立、沒設定就略過', () => {
    expect(seedDemoUser({ ...demo, NODE_ENV: 'development' })).toEqual({
      email: 'user@cornercafe.test',
      password: 'User1234',
    });
    expect(seedDemoUser({ SEED_USER_EMAIL: ' user@cornercafe.test ', SEED_USER_PASSWORD: ' User1234 ' })).toEqual({
      email: 'user@cornercafe.test',
      password: 'User1234',
    });
    expect(seedDemoUser({ SEED_USER_EMAIL: 'user@cornercafe.test', SEED_USER_PASSWORD: '' })).toBeNull();
    expect(seedDemoUser({})).toBeNull();
  });
});
