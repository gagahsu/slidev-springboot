package com.example.shop.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.shop.common.RspCode;
import com.example.shop.dto.CartItemRequest;
import com.example.shop.entity.CartItem;
import com.example.shop.entity.ProductStatus;
import com.example.shop.entity.ProductVariant;
import com.example.shop.exception.BizException;
import com.example.shop.repository.CartItemRepository;
import com.example.shop.repository.ProductVariantRepository;
import com.example.shop.vo.CartVO;

// 規格：specs/003-cart/spec.md。每個測試的名稱都以驗收條件編號開頭
@ExtendWith(MockitoExtension.class)
class CartServiceTest {

    private static final String EMAIL = "user1@cornercafe.test";

    @Mock
    private CartItemRepository cartItemRepository;

    @Mock
    private ProductVariantRepository variantRepository;

    @Mock
    private UserService userService;

    @InjectMocks
    private CartService cartService;

    // 用一個 List 假裝是資料庫裡這位會員的 cart_items
    private final List<CartItem> rows = new ArrayList<>();

    @BeforeEach
    void setUp() {
        when(userService.current(EMAIL)).thenReturn(Fixtures.user(1, EMAIL));
        org.mockito.Mockito.lenient().when(cartItemRepository.findByUserIdOrderById(1)).thenReturn(rows);
        org.mockito.Mockito.lenient().when(cartItemRepository.save(any(CartItem.class))).thenAnswer(inv -> {
            CartItem item = inv.getArgument(0);
            if (!rows.contains(item)) {
                rows.add(item);
            }
            return item;
        });
    }

    private void given(ProductVariant v) {
        when(variantRepository.findById(v.getId())).thenReturn(Optional.of(v));
    }

    private CartItem inCart(ProductVariant v, int quantity) {
        CartItem item = new CartItem();
        item.setUserId(1);
        item.setVariant(v);
        item.setQuantity(quantity);
        rows.add(item);
        org.mockito.Mockito.lenient().when(cartItemRepository.findByUserIdAndVariantId(1, v.getId()))
                .thenReturn(Optional.of(item));
        return item;
    }

    @Test
    @DisplayName("AC-01 加入新的規格：購物車多一行，數量就是送出的數量")
    void addNewVariant() {
        ProductVariant v = Fixtures.onSale(11, 450, 20);
        given(v);
        CartVO cart = cartService.add(EMAIL, new CartItemRequest(11, 2));
        assertEquals(1, cart.items().size());
        assertEquals(2, cart.items().get(0).quantity());
        assertEquals(900, cart.itemsAmount());
    }

    @Test
    @DisplayName("AC-02 同一個規格再加一次：數量相加（2 + 3 = 5）")
    void addSameVariantSumsQuantity() {
        ProductVariant v = Fixtures.onSale(11, 450, 20);
        given(v);
        inCart(v, 2);
        CartVO cart = cartService.add(EMAIL, new CartItemRequest(11, 3));
        assertEquals(1, cart.items().size());
        assertEquals(5, cart.items().get(0).quantity());
    }

    @Test
    @DisplayName("AC-03 相加後超過 10 件：400，每個規格最多 10 件")
    void overTenIsRejected() {
        ProductVariant v = Fixtures.onSale(11, 450, 50);
        given(v);
        inCart(v, 8);
        BizException ex = assertThrows(BizException.class, () -> cartService.add(EMAIL, new CartItemRequest(11, 3)));
        assertEquals(RspCode.PARAM_ERROR, ex.getRspCode());
        assertEquals("每個規格最多 10 件", ex.getMessage());
    }

    @Test
    @DisplayName("AC-04 超過庫存：409，訊息告訴客人還剩幾件")
    void overStockIsRejected() {
        ProductVariant v = Fixtures.onSale(11, 450, 3);
        given(v);
        BizException ex = assertThrows(BizException.class, () -> cartService.add(EMAIL, new CartItemRequest(11, 4)));
        assertEquals(RspCode.STOCK_NOT_ENOUGH, ex.getRspCode());
        assertEquals("庫存不足，剩 3 件", ex.getMessage());
        verify(cartItemRepository, never()).save(any());
    }

    @Test
    @DisplayName("AC-05 下架的商品不能加入：400")
    void offShelfIsRejected() {
        ProductVariant v = Fixtures.variant(12, "季節限定 冬日特調", "半磅", 520, 10, ProductStatus.OFF_SHELF);
        given(v);
        BizException ex = assertThrows(BizException.class, () -> cartService.add(EMAIL, new CartItemRequest(12, 1)));
        assertEquals(RspCode.PARAM_ERROR, ex.getRspCode());
        assertEquals("這個商品已下架", ex.getMessage());
    }

    @Test
    @DisplayName("AC-06 小計 999 元：運費 80，還差 1 元免運")
    void justBelowThreshold() {
        inCart(Fixtures.onSale(11, 333, 20), 3);
        CartVO cart = cartService.get(EMAIL);
        assertEquals(999, cart.itemsAmount());
        assertEquals(80, cart.shippingFee());
        assertEquals(1079, cart.totalAmount());
        assertEquals(1, cart.freeShippingGap());
    }

    @Test
    @DisplayName("AC-07 小計剛好 1,000 元：免運")
    void exactlyThreshold() {
        inCart(Fixtures.onSale(11, 500, 20), 2);
        CartVO cart = cartService.get(EMAIL);
        assertEquals(0, cart.shippingFee());
        assertEquals(1000, cart.totalAmount());
    }

    @Test
    @DisplayName("AC-09 合併：瀏覽器 3 件 + 資料庫 2 件 = 5 件")
    void mergeSums() {
        ProductVariant v = Fixtures.onSale(11, 450, 20);
        given(v);
        inCart(v, 2);
        CartVO cart = cartService.merge(EMAIL, List.of(new CartItemRequest(11, 3)));
        assertEquals(5, cart.items().get(0).quantity());
    }

    @Test
    @DisplayName("AC-10 合併：超過上限或庫存時調成最多能買的數量，不報錯")
    void mergeClamps() {
        ProductVariant plenty = Fixtures.onSale(11, 450, 50);
        ProductVariant scarce = Fixtures.onSale(13, 380, 4);
        given(plenty);
        given(scarce);
        inCart(plenty, 7);
        CartVO cart = cartService.merge(EMAIL, List.of(new CartItemRequest(11, 6), new CartItemRequest(13, 6)));
        assertEquals(10, cart.items().get(0).quantity()); // 7 + 6 = 13 → 上限 10
        assertEquals(4, cart.items().get(1).quantity());  // 6 → 庫存只有 4
    }

    @Test
    @DisplayName("AC-11 合併：下架、售完、不存在的規格直接略過")
    void mergeSkipsUnsellable() {
        given(Fixtures.variant(12, "季節限定 冬日特調", "半磅", 520, 10, ProductStatus.OFF_SHELF));
        given(Fixtures.onSale(14, 300, 0));
        when(variantRepository.findById(99)).thenReturn(Optional.empty());
        CartVO cart = cartService.merge(EMAIL, List.of(
                new CartItemRequest(12, 1), new CartItemRequest(14, 1), new CartItemRequest(99, 1)));
        assertEquals(0, cart.items().size());
        verify(cartItemRepository, never()).save(any());
    }

    @Test
    @DisplayName("AC-16 已在購物車裡的商品下架後不能改數量：400，數量不變")
    void updateOffShelfIsRejected() {
        ProductVariant v = Fixtures.variant(12, "季節限定 冬日特調", "半磅", 520, 10, ProductStatus.OFF_SHELF);
        CartItem item = inCart(v, 1);
        BizException ex = assertThrows(BizException.class, () -> cartService.update(EMAIL, 12, 2));
        assertEquals(RspCode.PARAM_ERROR, ex.getRspCode());
        assertEquals("這個商品已下架", ex.getMessage());
        assertEquals(1, item.getQuantity());
    }
}
