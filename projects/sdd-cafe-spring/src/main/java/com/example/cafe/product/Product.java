package com.example.cafe.product;

import com.fasterxml.jackson.annotation.JsonIgnore;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * 品項 {@code products}（spec §5）。
 * JSON 只輸出 spec §6 的 5 個欄位：id、category、name、description、price；沒有說明時 description 為 null。
 */
@Entity
@Table(name = "products")
public class Product {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String category;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(length = 200)
    private String description;

    @Column(nullable = false)
    private int price;

    /** 1 = 供應中、0 = 暫停供應。 */
    @JsonIgnore
    @Column(nullable = false)
    private int available;

    @JsonIgnore
    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    protected Product() {
    }

    public Long getId() {
        return id;
    }

    public String getCategory() {
        return category;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public int getPrice() {
        return price;
    }

    public int getAvailable() {
        return available;
    }

    public int getSortOrder() {
        return sortOrder;
    }
}
