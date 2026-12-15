'use client';
// 訪客購物車的存放處：localStorage + useSyncExternalStore（003 plan §3.2）。
// 規則與資料整理在 lib/cart/guest-cart.ts（純函式）；這裡只負責讀寫與通知畫面更新。
// - 伺服器端快照是空購物車，避免 hydration 不一致（伺服器沒有 localStorage）。
// - 同一個分頁寫入時通知自己的訂閱者；其他分頁靠 storage 事件同步。
// - localStorage 不能用（隱私模式、被停用）時當作空的、寫入失敗就算了，不讓畫面壞掉。
import { useSyncExternalStore } from 'react';
import { parseStored, type GuestLine } from '@/lib/cart/guest-cart';

export const GUEST_CART_KEY = 'cafe-shop.guest-cart.v1';

const EMPTY: readonly GuestLine[] = Object.freeze([]);
const listeners = new Set<() => void>();

// useSyncExternalStore 要求快照在資料沒變時是同一個物件：用原始字串當快取的 key
let cachedRaw: string | null = null;
let cachedItems: readonly GuestLine[] = EMPTY;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(GUEST_CART_KEY);
  } catch {
    return null;
  }
}

function notify() {
  for (const l of listeners) l();
}

/** 目前瀏覽器裡的訪客購物車（資料沒變時回傳同一個陣列） */
export function readGuestCart(): readonly GuestLine[] {
  const raw = readRaw();
  if (raw === cachedRaw) return cachedItems;
  cachedRaw = raw;
  cachedItems = raw === null ? EMPTY : parseStored(raw);
  return cachedItems;
}

/** 寫入；空的就刪掉 key */
export function writeGuestCart(items: readonly GuestLine[]): void {
  try {
    if (items.length === 0) window.localStorage.removeItem(GUEST_CART_KEY);
    else window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
  } catch {
    // 存不進去（容量滿、被停用）：畫面維持原本的資料
  }
  notify();
}

/** 合併成功（或資料本身有問題）後清掉（T10） */
export function clearGuestCart(): void {
  writeGuestCart([]);
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    // e.key 是 null 表示整個 localStorage 被清掉
    if (e.key === null || e.key === GUEST_CART_KEY) onChange();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onStorage);
  };
}

const getServerSnapshot = () => EMPTY;

/** 在 Client Component 裡讀訪客購物車；其他分頁改了也會更新 */
export function useGuestCartItems(): readonly GuestLine[] {
  return useSyncExternalStore(subscribe, readGuestCart, getServerSnapshot);
}
