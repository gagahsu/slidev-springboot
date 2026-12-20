package com.example.shop.service;

import com.example.shop.entity.Product;
import com.example.shop.entity.ProductStatus;
import com.example.shop.entity.ProductVariant;
import com.example.shop.entity.User;

// 測試用的假資料：只填測試需要的欄位
final class Fixtures {

    private Fixtures() {
    }

    static User user(int id, String email) {
        User u = new User();
        u.setId(id);
        u.setEmail(email);
        u.setName("測試會員");
        u.setRole("USER");
        return u;
    }

    static ProductVariant variant(int id, String productName, String variantName, int price, int stock,
            ProductStatus status) {
        Product p = new Product();
        p.setId(id * 100);
        p.setName(productName);
        p.setStatus(status);
        ProductVariant v = new ProductVariant();
        v.setId(id);
        v.setProduct(p);
        v.setName(variantName);
        v.setPrice(price);
        v.setStock(stock);
        return v;
    }

    static ProductVariant onSale(int id, int price, int stock) {
        return variant(id, "衣索比亞 耶加雪菲", "半磅 / 淺焙", price, stock, ProductStatus.ON_SALE);
    }
}
