import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { CartService } from './cart.service';
import { ProductDetail, Variant } from './models';

// 規格：specs/003-cart/spec.md。訪客購物車的規則在前端也寫了一份（存在 localStorage），所以前端也要測。
// 後端同一條規則的測試：CartServiceTest、ShippingPolicyTest
describe('CartService（訪客購物車）', () => {
  let cart: CartService;

  const product: ProductDetail = {
    id: 6, categoryId: 1, categoryName: '咖啡豆', name: '衣索比亞 耶加雪菲', description: null, price: 333,
    imageUrl: null, status: 'ON_SALE', sortOrder: 1, variants: [],
  };
  const variant = (id: number, price: number, stock: number): Variant => ({ id, name: '半磅', sku: `SKU-${id}`, price, stock });

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
    cart = TestBed.inject(CartService);
  });

  it('AC-02 同一個規格再加一次：數量相加', () => {
    const v = variant(11, 450, 20);
    cart.add(product, v, 2);
    cart.add(product, v, 3);
    expect(cart.cart().items.length).toBe(1);
    expect(cart.cart().items[0].quantity).toBe(5);
  });

  it('AC-03 相加後超過 10 件：每個規格最多 10 件', () => {
    const v = variant(11, 450, 50);
    cart.add(product, v, 8);
    expect(() => cart.add(product, v, 3)).toThrowError('每個規格最多 10 件');
    expect(cart.cart().items[0].quantity).toBe(8);
  });

  it('AC-04 超過庫存：庫存不足，剩 3 件', () => {
    expect(() => cart.add(product, variant(11, 450, 3), 4)).toThrowError('庫存不足，剩 3 件');
    expect(cart.cart().items.length).toBe(0);
  });

  it('AC-06 小計 999：運費 80，還差 1 元免運', () => {
    cart.add(product, variant(11, 333, 20), 3);
    expect(cart.cart()).toMatchObject({ itemsAmount: 999, shippingFee: 80, totalAmount: 1079, freeShippingGap: 1 });
  });

  it('AC-07 小計剛好 1,000：免運', () => {
    cart.add(product, variant(11, 500, 20), 2);
    expect(cart.cart()).toMatchObject({ itemsAmount: 1000, shippingFee: 0, totalAmount: 1000, freeShippingGap: 0 });
  });

  it('AC-08 空購物車：不收運費', () => {
    expect(cart.cart()).toMatchObject({ itemsAmount: 0, shippingFee: 0, totalAmount: 0 });
  });

  it('AC-14 訪客改數量也照同樣的規則：超過 10 件、超過庫存都擋下', () => {
    cart.add(product, variant(11, 450, 12), 2);
    expect(() => cart.update(11, 11)).toThrowError('每個規格最多 10 件');
    cart.add(product, variant(13, 380, 3), 1);
    expect(() => cart.update(13, 4)).toThrowError('庫存不足，剩 3 件');
    cart.update(11, 5);
    expect(cart.cart().items[0].quantity).toBe(5);
  });

  it('重新整理後還在（存在 localStorage）', () => {
    cart.add(product, variant(11, 450, 20), 2);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient()] });
    expect(TestBed.inject(CartService).count()).toBe(2);
  });
});
