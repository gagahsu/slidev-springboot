// GET /api/products：上架商品列表（002 R1～R4；plan §3.1、§3.2）。
// 只做讀參數、整理參數、呼叫 service、包成 AppResponse（constitution §2）；公開 API，不看登入（AC-07）。
import type { NextRequest } from 'next/server';
import { handle, ok } from '@/lib/http';
import { listProducts } from '@/lib/services/catalog';
import { parseProductListQuery } from '@/lib/validation/catalog';

export async function GET(request: NextRequest) {
  return handle(async () => ok(await listProducts(parseProductListQuery(request.nextUrl.searchParams))));
}
