// 會員測試資料（plan 001 §2）：直接寫資料庫（bcrypt），不經過註冊 API。
import bcrypt from 'bcryptjs';
import { signToken, TOKEN_TTL_SECONDS } from '@/lib/auth/token';
import { prisma } from './db';

let seq = 0;

export type UserInput = {
  email?: string;
  password?: string;
  name?: string;
  phone?: string | null;
  role?: 'USER' | 'ADMIN';
};

export const DEFAULT_PASSWORD = 'password123';

/** 建一個會員；Email 沒給就用 user{n}@cafe.test，密碼預設 password123 */
export async function createUser(input: UserInput = {}) {
  const n = ++seq;
  return prisma.user.create({
    data: {
      email: input.email ?? `user${n}@cafe.test`,
      // 測試用成本 4，比較快；正式程式用 10（plan §3.2）
      passwordHash: await bcrypt.hash(input.password ?? DEFAULT_PASSWORD, 4),
      name: input.name ?? `會員${n}`,
      phone: input.phone ?? null,
      role: input.role ?? 'USER',
    },
  });
}

type TokenUser = { id: number; role: 'USER' | 'ADMIN' };

/** Authorization header 的值 */
export async function bearer(user: TokenUser): Promise<string> {
  return `Bearer ${await signToken(user)}`;
}

/** 已經過期的 token（簽發時間是 120 分鐘又 1 秒前） */
export async function expiredToken(user: TokenUser): Promise<string> {
  return signToken(user, new Date(Date.now() - (TOKEN_TTL_SECONDS + 1) * 1000));
}
