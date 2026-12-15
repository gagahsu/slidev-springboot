// 005 T4 ItemName（規格 R6、AC-19；plan §3.3）。
// 每一項 `商品名稱 規格名稱 x 數量`，用 `#` 串起來（綠界付款頁一項一行）。
// 長度用 UTF-8 位元組算（T-Q10）：超過 400 → `第一項名稱 等 N 項`（N 是總項數），
// 第一項名稱超過 100 字先截到 100 字（用 code point 切，不切壞中文或 emoji）。
export type ItemNameItem = { productName: string; variantName: string; quantity: number };

const MAX_BYTES = 400;
const MAX_FIRST_NAME_CHARS = 100;

/** `#` 是綠界的分隔字元 → 全形 `＃`；`<`、`>` 拿掉（/2858/ 不能有 HTML 標籤）。 */
function clean(s: string): string {
  return s.replace(/#/g, '＃').replace(/[<>]/g, '');
}

function itemTitle(item: ItemNameItem): string {
  return `${clean(item.productName)} ${clean(item.variantName)}`;
}

export function buildItemName(items: ItemNameItem[]): string {
  const full = items.map((item) => `${itemTitle(item)} x ${item.quantity}`).join('#');
  if (Buffer.byteLength(full, 'utf8') <= MAX_BYTES) return full;

  const firstName = [...itemTitle(items[0])].slice(0, MAX_FIRST_NAME_CHARS).join('');
  return `${firstName} 等 ${items.length} 項`;
}
