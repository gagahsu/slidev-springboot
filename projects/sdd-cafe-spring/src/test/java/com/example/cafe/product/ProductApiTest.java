package com.example.cafe.product;

import static org.hamcrest.Matchers.aMapWithSize;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

/** GET /api/products（spec §5、§6；plan §4）。資料來自 data.sql 的 12 筆品項。 */
@SpringBootTest
@AutoConfigureMockMvc
class ProductApiTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    @DisplayName("AC-01 菜單（API）：200，11 個品項、4 個分類，沒有「季節水果塔」")
    void listsAvailableProducts() throws Exception {
        mockMvc.perform(get("/api/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(11)))
                .andExpect(jsonPath("$[*].name", not(hasItem("季節水果塔"))))
                .andExpect(jsonPath("$[*].category", hasItem("咖啡")))
                .andExpect(jsonPath("$[*].category", hasItem("茶飲")))
                .andExpect(jsonPath("$[*].category", hasItem("甜點")))
                .andExpect(jsonPath("$[*].category", hasItem("輕食")));
    }

    @Test
    @DisplayName("AC-01 菜單順序（API）：分類依咖啡、茶飲、甜點、輕食，同分類依 sort_order")
    void ordersByCategoryThenSortOrder() throws Exception {
        mockMvc.perform(get("/api/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].name", contains(
                        "美式咖啡", "拿鐵", "卡布奇諾", "手沖單品",
                        "伯爵紅茶", "蜂蜜檸檬", "抹茶拿鐵",
                        "原味司康", "巴斯克乳酪",
                        "火腿起司三明治", "蔬菜貝果")))
                .andExpect(jsonPath("$[*].id", contains(1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12)));
    }

    @Test
    @DisplayName("AC-01 回傳格式（API）：每筆只有 spec §6 的 5 個欄位，拿鐵跟範例一致")
    void returnsSpecFieldsOnly() throws Exception {
        mockMvc.perform(get("/api/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*]", everyItem(aMapWithSize(5))))
                .andExpect(jsonPath("$[1].id").value(2))
                .andExpect(jsonPath("$[1].category").value("咖啡"))
                .andExpect(jsonPath("$[1].name").value("拿鐵"))
                .andExpect(jsonPath("$[1].description").value("濃縮咖啡加上綿密奶泡"))
                .andExpect(jsonPath("$[1].price").value(120));
    }

    @Test
    @DisplayName("AC-01 沒有說明（API）：description 回 null，欄位仍在")
    void missingDescriptionIsNull() throws Exception {
        mockMvc.perform(get("/api/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[5].name").value("蜂蜜檸檬"))
                .andExpect(jsonPath("$[5]", hasKey("description")))
                .andExpect(jsonPath("$[5].description").value(nullValue()))
                .andExpect(jsonPath("$[9].name").value("火腿起司三明治"))
                .andExpect(jsonPath("$[9].description").value(nullValue()));
    }
}
