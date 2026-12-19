// GET /api/products/{id}：上架商品明細（002 R1、R4；plan §3.3）。
// 只做讀參數、呼叫 service、包成 AppResponse（constitution §2）；id 的檢查與 404 在 service。公開 API，不看登入（AC-07）。
import type { NextRequest } from 'next/server';
import { handle, ok } from '@/lib/http';
import { getProduct } from '@/lib/services/catalog';

export async function GET(_request: NextRequest, ctx: RouteContext<'/api/products/[id]'>) {
  return handle(async () => {
    const { id } = await ctx.params;
    return ok(await getProduct(id));
  });
}
