package com.example.shop.integration;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;

import com.example.shop.common.RspCode;
import com.example.shop.dto.CheckoutRequest;
import com.example.shop.exception.BizException;
import com.example.shop.service.OrderService;

// 規格：specs/004-orders/spec.md 的 AC-04、AC-05。要連真的 MySQL，用 ./gradlew integrationTest 執行
// 資料庫 cafe_shop_it 會自動建立，資料表由 Flyway 建好（V1、V2）
@Tag("integration")
@SpringBootTest(properties = {
        "spring.datasource.url=${IT_DB_URL:jdbc:mysql://localhost:3306/cafe_shop_it?createDatabaseIfNotExist=true}",
        "spring.datasource.username=${DB_USERNAME:root}",
        "spring.datasource.password=${DB_PASSWORD:root}" })
class OversellIT {

    private static final CheckoutRequest RECEIVER =
            new CheckoutRequest("王小明", "0912345678", "台北市中正區轉角路 1 號", null);

    @Autowired
    private OrderService orderService;

    @Autowired
    private JdbcTemplate jdbc;

    @BeforeEach
    void clean() {
        jdbc.update("DELETE FROM cart_items WHERE user_id IN (2, 3)");
        jdbc.update("DELETE FROM payments WHERE order_id IN (SELECT id FROM orders WHERE user_id IN (2, 3))");
        jdbc.update("DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id IN (2, 3))");
        jdbc.update("DELETE FROM orders WHERE user_id IN (2, 3)");
    }

    private void putInCart(int userId, int variantId, int quantity) {
        jdbc.update("INSERT INTO cart_items (user_id, variant_id, quantity) VALUES (?, ?, ?)", userId, variantId, quantity);
    }

    private int stock(int variantId) {
        return jdbc.queryForObject("SELECT stock FROM product_variants WHERE id = ?", Integer.class, variantId);
    }

    @Test
    @DisplayName("AC-05 兩個人同時買最後一件：只有一個人成功，庫存剛好變成 0")
    void twoBuyersOneLastItem() throws Exception {
        jdbc.update("UPDATE product_variants SET stock = 1 WHERE id = 4");
        putInCart(2, 4, 1);
        putInCart(3, 4, 1);

        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Future<String>> results = new ArrayList<>();
        for (String email : List.of("user1@cornercafe.test", "user2@cornercafe.test")) {
            results.add(pool.submit(() -> {
                start.await();                       // 兩條執行緒等在同一條起跑線
                try {
                    orderService.create(email, RECEIVER);
                    return "成功";
                } catch (BizException e) {
                    return e.getRspCode().name();
                }
            }));
        }
        start.countDown();
        List<String> outcomes = new ArrayList<>();
        for (Future<String> f : results) {
            outcomes.add(f.get());
        }
        pool.shutdown();

        assertEquals(1, outcomes.stream().filter("成功"::equals).count(), outcomes.toString());
        assertEquals(1, outcomes.stream().filter(RspCode.STOCK_NOT_ENOUGH.name()::equals).count(), outcomes.toString());
        assertEquals(0, stock(4));
    }

    @Test
    @DisplayName("AC-04 第二項庫存不夠：整張訂單失敗，第一項已經扣掉的庫存也要復原")
    void rollbackWhenSecondItemFails() {
        jdbc.update("UPDATE product_variants SET stock = 25 WHERE id = 1");
        jdbc.update("UPDATE product_variants SET stock = 0 WHERE id = 3");
        putInCart(2, 1, 2);   // 第一項：夠
        putInCart(2, 3, 1);   // 第二項：不夠

        BizException ex = org.junit.jupiter.api.Assertions.assertThrows(BizException.class,
                () -> orderService.create("user1@cornercafe.test", RECEIVER));
        assertEquals(RspCode.STOCK_NOT_ENOUGH, ex.getRspCode());
        assertEquals(25, stock(1));   // 沒有被扣走 2 件
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM orders WHERE user_id = 2", Integer.class));
        assertEquals(2, jdbc.queryForObject("SELECT COUNT(*) FROM cart_items WHERE user_id = 2", Integer.class));
    }
}
