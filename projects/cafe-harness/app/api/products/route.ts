import { listProducts } from '@/lib/products'

export const dynamic = 'force-dynamic'

export function GET() {
  return Response.json(listProducts())
}
