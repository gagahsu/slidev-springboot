package com.example.shop.entity;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.Set;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

// 規格：specs/004-orders/spec.md 的狀態圖（AC-10）。把 5 × 5 = 25 種組合全部檢查一次
class OrderStatusTest {

    // 規格上「允許」的箭頭，只有這 5 條；其他 20 種都要被拒絕
    private static final Set<String> ALLOWED = Set.of(
            "PENDING_PAYMENT>PAID",
            "PENDING_PAYMENT>CANCELLED",
            "PAID>SHIPPED",
            "PAID>CANCELLED",
            "SHIPPED>COMPLETED");

    @Test
    @DisplayName("AC-10 狀態只能照圖往前走：25 種組合只有 5 種允許")
    void onlyArrowsInTheSpecAreAllowed() {
        int allowed = 0;
        for (OrderStatus from : OrderStatus.values()) {
            for (OrderStatus to : OrderStatus.values()) {
                boolean expected = ALLOWED.contains(from + ">" + to);
                assertEquals(expected, from.canChangeTo(to), from + " → " + to);
                if (expected) {
                    allowed++;
                }
            }
        }
        assertEquals(5, allowed);
    }
}
