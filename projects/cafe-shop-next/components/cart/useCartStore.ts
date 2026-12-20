'use client';
// 購物車的兩種存放處、同一個介面（003 plan §3.2）。<CartView>、<AddToCart> 只認 CartStore，不知道資料存在哪裡。
// - useGuestCart()：訪客，localStorage（guest-cart-store.ts）；規則用 lib/cart/guest-cart.ts → rules.ts（R9），不打 API。
// - useMemberCart(initialCart)：會員，打購物車 API（cookie 登入、同源 fetch 會帶 Origin，過得了 ADR-002 的 CSRF 檢查）。
//   成功時 API 回整個 Cart，直接換掉 state；失敗時把 { code, message } 當成錯誤顯示。
//   401（cookie 過期）→ needLogin，畫面顯示「請先登入」和登入連結；不改存到瀏覽器（plan §6 Q10）。
import { useCallback, useMemo, useState } from 'react';
import { addGuest, removeGuest, setGuestQuantity, toCart, type GuestLine } from '@/lib/cart/guest-cart';
import type { AppResponse, Cart } from '@/lib/types';
import { readGuestCart, useGuestCartItems, writeGuestCart } from './guest-cart-store';

/** 動作失敗：status 是 HTTP 狀態（網路錯誤是 0），message 直接顯示 */
export type CartActionError = { status: number; message: string };

export type CartStore = {
  /** 跟 GET /api/cart 的 data 一樣 */
  cart: Cart;
  mode: 'guest' | 'member';
  /** 加入：variantId、quantity 之外，訪客要存的顯示資料與加入當時的價格、庫存（R9、R10；會員只送 variantId、quantity） */
  add(input: GuestLine): Promise<CartActionError | null>;
  setQuantity(variantId: number, qty: number): Promise<CartActionError | null>;
  remove(variantId: number): Promise<CartActionError | null>;
  /** 會員收到 401：要重新登入（訪客永遠是 false） */
  needLogin: boolean;
};

/** 網路斷掉、回應不是 JSON 時顯示的訊息（規格沒有寫，畫面自己的） */
export const NETWORK_ERROR_MESSAGE = '連線失敗，請稍後再試';

export function useGuestCart(): CartStore {
  const items = useGuestCartItems();
  const cart = useMemo(() => toCart(items), [items]);

  // 每次都從 localStorage 重讀：其他分頁可能剛改過
  const add = useCallback(async (input: GuestLine) => {
    const result = addGuest(readGuestCart(), input);
    if (!result.error) writeGuestCart(result.items);
    return result.error;
  }, []);

  const setQuantity = useCallback(async (variantId: number, qty: number) => {
    const result = setGuestQuantity(readGuestCart(), variantId, qty);
    if (!result.error) writeGuestCart(result.items);
    return result.error;
  }, []);

  const remove = useCallback(async (variantId: number) => {
    writeGuestCart(removeGuest(readGuestCart(), variantId));
    return null;
  }, []);

  return { cart, mode: 'guest', add, setQuantity, remove, needLogin: false };
}

type ApiResult = { cart: Cart; error: null } | { cart: null; error: CartActionError };

async function callCartApi(url: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown): Promise<ApiResult> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return { cart: null, error: { status: 0, message: NETWORK_ERROR_MESSAGE } };
  }
  let json: AppResponse<Cart> | null = null;
  try {
    json = (await res.json()) as AppResponse<Cart>;
  } catch {
    // 回應不是 JSON（例如代理伺服器的錯誤頁）
  }
  if (res.ok && json?.data) return { cart: json.data, error: null };
  return { cart: null, error: { status: res.status, message: json?.message || NETWORK_ERROR_MESSAGE } };
}

/** 空的購物車：明細頁的 <AddToCart> 只加入、不顯示購物車，會員的 store 用它當初始值（不必在明細頁查購物車） */
export const EMPTY_CART: Cart = { items: [], itemsAmount: 0, shippingFee: 0, totalAmount: 0, freeShippingGap: 0 };

export function useMemberCart(initialCart: Cart): CartStore {
  const [state, setState] = useState({ initial: initialCart, cart: initialCart });
  const [needLogin, setNeedLogin] = useState(false);

  // 頁面重新拿資料（例如 T10 合併後 router.refresh()）時換成伺服器給的新購物車
  let cart = state.cart;
  if (state.initial !== initialCart) {
    setState({ initial: initialCart, cart: initialCart });
    cart = initialCart;
  }

  const run = useCallback(async (url: string, method: 'POST' | 'PUT' | 'DELETE', body?: unknown) => {
    const result = await callCartApi(url, method, body);
    if (result.error) {
      if (result.error.status === 401) setNeedLogin(true);
      return result.error;
    }
    setNeedLogin(false);
    setState((s) => ({ ...s, cart: result.cart }));
    return null;
  }, []);

  const add = useCallback(
    (input: GuestLine) => run('/api/cart/items', 'POST', { variantId: input.variantId, quantity: input.quantity }),
    [run],
  );
  const setQuantity = useCallback(
    (variantId: number, qty: number) => run(`/api/cart/items/${variantId}`, 'PUT', { quantity: qty }),
    [run],
  );
  const remove = useCallback((variantId: number) => run(`/api/cart/items/${variantId}`, 'DELETE'), [run]);

  return { cart, mode: 'member', add, setQuantity, remove, needLogin };
}
