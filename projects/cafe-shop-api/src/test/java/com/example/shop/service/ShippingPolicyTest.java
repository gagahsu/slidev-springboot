package com.example.shop.service;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

// 規格：specs/003-cart/spec.md 的運費規則（AC-06～AC-08）
class ShippingPolicyTest {

    @DisplayName("運費：滿 1,000 免運，否則 80；空購物車不收運費")
    @ParameterizedTest(name = "小計 {0} 元 → 運費 {1}，還差 {2} 元免運")
    @CsvSource({
            "0,    0,  1000",   // AC-08 空購物車
            "1,    80, 999",
            "999,  80, 1",      // AC-06 差一元
            "1000, 0,  0",      // AC-07 剛好門檻
            "1500, 0,  0"
    })
    void fee(int itemsAmount, int expectedFee, int expectedGap) {
        assertEquals(expectedFee, ShippingPolicy.fee(itemsAmount));
        assertEquals(expectedGap, ShippingPolicy.freeShippingGap(itemsAmount));
    }
}
