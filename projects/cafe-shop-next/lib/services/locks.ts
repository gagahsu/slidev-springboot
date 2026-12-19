// 交易裡用的 advisory lock（003 plan §3.4、004 plan §3.2）。
// 購物車寫入和下單用同一把鎖，同一位會員的這些動作一次一個。
import type { Prisma } from '@/lib/generated/prisma/client';

/**
 * 購物車的 advisory lock 命名空間：pg_advisory_xact_lock(CART_LOCK_NS, userId)。
 * 固定的整數，避免跟以後別的 advisory lock 撞號。
 */
const CART_LOCK_NS = 3003;

/**
 * 在交易裡排隊：同一位會員的購物車寫入、下單一次一個；鎖跟著交易結束自動放掉。
 * 一定要傳交易的 tx，不能用 prisma（xact lock 在自動 commit 的單句裡拿了馬上就放掉）。
 */
export async function lockCart(tx: Prisma.TransactionClient, userId: number): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${CART_LOCK_NS}::int, ${userId}::int)`;
}
