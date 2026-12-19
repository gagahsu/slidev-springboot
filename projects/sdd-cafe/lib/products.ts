import { getDb } from './db'

export interface Product {
  id: number
  category: string
  name: string
  description: string | null
  price: number
}

/** 分類的顯示順序（spec §5） */
export const CATEGORIES = ['咖啡', '茶飲', '甜點', '輕食']

/** 供應中的品項，依分類順序、再依 sort_order（spec §5、§6）。 */
export function listProducts(): Product[] {
  return getDb()
    .prepare(
      `SELECT id, category, name, description, price
         FROM products
        WHERE available = 1
        ORDER BY CASE category WHEN '咖啡' THEN 1 WHEN '茶飲' THEN 2 WHEN '甜點' THEN 3 WHEN '輕食' THEN 4 ELSE 9 END,
                 sort_order`,
    )
    .all() as Product[]
}
