// 訂單畫面共用的顯示格式（純函式，Server／Client Component 都能用）。

/** 金額：NT$ 1,350（跟購物車頁一樣） */
export const money = (n: number) => `NT$ ${n.toLocaleString('zh-TW')}`;

/** 契約的台北本地時間 `2026-12-14T15:30:00` → `2026-12-14 15:30` */
export const displayTime = (localIso: string) => localIso.slice(0, 16).replace('T', ' ');
