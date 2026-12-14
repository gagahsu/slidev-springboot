package com.example.shop.contract;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assumptions.assumeTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import java.io.Reader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.cache.CacheManager;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.userdetails.User;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.yaml.snakeyaml.Yaml;

import com.example.shop.common.PageResponse;
import com.example.shop.config.SecurityConfig;
import com.example.shop.controller.AuthController;
import com.example.shop.controller.CartController;
import com.example.shop.controller.CatalogController;
import com.example.shop.controller.OrderController;
import com.example.shop.security.JwtUtil;
import com.example.shop.service.AuthService;
import com.example.shop.service.CartService;
import com.example.shop.service.CategoryService;
import com.example.shop.service.OrderService;
import com.example.shop.service.PaymentService;
import com.example.shop.service.ProductService;
import com.example.shop.vo.CartItemVO;
import com.example.shop.vo.CartVO;
import com.example.shop.vo.CategoryVO;
import com.example.shop.vo.LoginVO;
import com.example.shop.vo.OrderDetailVO;
import com.example.shop.vo.OrderItemVO;
import com.example.shop.vo.OrderSummaryVO;
import com.example.shop.vo.ProductDetailVO;
import com.example.shop.vo.ProductListVO;
import com.example.shop.vo.VariantVO;

// 契約測試：後端真正送出去的 JSON，跟 specs/contracts/openapi.yaml 寫的欄位一不一樣
// - 契約要求（required）的欄位，回應裡一定要有
// - 回應裡多出契約沒寫的欄位，也算不一致（前端不知道有這個欄位，等於沒人在用，或是契約忘了更新）
// 契約檔的位置：系統屬性 contract.file（build.gradle 預設 ../specs/contracts/openapi.yaml）；找不到就略過
@WebMvcTest(controllers = { AuthController.class, CartController.class, CatalogController.class, OrderController.class })
@Import({ SecurityConfig.class, JwtUtil.class, ContractTest.TestCache.class })
@TestPropertySource(properties = {
        "jwt.secret=test-secret-key-for-contract-tests-at-least-32-bytes",
        "app.frontend-url=http://localhost:4200",
        "app.upload-dir=build/test-uploads" })
class ContractTest {

    @TestConfiguration
    static class TestCache {
        @Bean
        CacheManager cacheManager() {
            return new ConcurrentMapCacheManager();
        }
    }

    private static Map<String, Object> schemas;

    @Autowired
    private MockMvc mvc;
    @Autowired
    private JwtUtil jwtUtil;

    @MockitoBean
    private AuthService authService;
    @MockitoBean
    private CartService cartService;
    @MockitoBean
    private CategoryService categoryService;
    @MockitoBean
    private ProductService productService;
    @MockitoBean
    private OrderService orderService;
    @MockitoBean
    private PaymentService paymentService;

    @SuppressWarnings("unchecked")
    @BeforeAll
    static void loadContract() throws Exception {
        Path file = Path.of(System.getProperty("contract.file", "../specs/contracts/openapi.yaml"));
        assumeTrue(Files.exists(file), "找不到契約檔 " + file.toAbsolutePath() + "，略過契約測試");
        try (Reader r = Files.newBufferedReader(file)) {
            Map<String, Object> doc = new Yaml().load(r);
            schemas = (Map<String, Object>) ((Map<String, Object>) doc.get("components")).get("schemas");
        }
    }

    @BeforeEach
    void sampleData() {
        when(authService.loadUserByUsername("user1@cornercafe.test")).thenReturn(
                User.withUsername("user1@cornercafe.test").password("x").roles("USER").build());
        LocalDateTime now = LocalDateTime.of(2026, 12, 14, 15, 30);
        CartItemVO item = new CartItemVO(11, 6, "衣索比亞 耶加雪菲", "半磅 / 淺焙", "/uploads/product-6.jpg", 333, 20, 3, 999);
        when(cartService.get(anyString())).thenReturn(new CartVO(List.of(item), 999, 80, 1079, 1));
        when(categoryService.list()).thenReturn(List.of(new CategoryVO(1, "咖啡豆", 1)));
        ProductListVO p = new ProductListVO(6, 1, "咖啡豆", "衣索比亞 耶加雪菲", "花香、柑橘", 333, "/uploads/product-6.jpg", "ON_SALE", false);
        when(productService.search(any(), any(), any(), anyInt(), anyInt())).thenReturn(new PageResponse<>(List.of(p), 0, 12, 1, 1));
        when(productService.detail(6)).thenReturn(new ProductDetailVO(6, 1, "咖啡豆", "衣索比亞 耶加雪菲", "花香、柑橘", 333,
                "/uploads/product-6.jpg", "ON_SALE", 1, List.of(new VariantVO(11, "半磅 / 淺焙", "BEAN-YIR-H", 333, 20))));
        OrderItemVO oi = new OrderItemVO(6, 11, "衣索比亞 耶加雪菲", "半磅 / 淺焙", 333, 3, 999);
        OrderDetailVO od = new OrderDetailVO("CS261214004217", "PENDING_PAYMENT", "待付款", 999, 80, 1079, "王小明",
                "0912345678", "台北市中正區轉角路 1 號", null, null, now, null, null, null, null, null, List.of(oi), null, null);
        when(orderService.myOrder(anyString(), anyString())).thenReturn(od);
        when(orderService.myOrders(anyString())).thenReturn(
                List.of(new OrderSummaryVO("CS261214004217", "PENDING_PAYMENT", "待付款", 1079, 1, "王小明", now)));
        when(authService.login(any())).thenReturn(new LoginVO("eyJ...", "王小明", "USER"));
    }

    private Object data(MockHttpServletRequestBuilder req) throws Exception {
        String json = mvc.perform(req.header("Authorization", "Bearer " + jwtUtil.generateToken("user1@cornercafe.test")))
                .andReturn().getResponse().getContentAsString();
        Map<?, ?> body = new Yaml().load(json);   // JSON 是 YAML 的子集，直接用 SnakeYAML 讀
        assertEquals(List.of("code", "message", "data"), new ArrayList<>(body.keySet()), "AppResponse 的外層");
        return body.get("data");
    }

    private void assertMatches(String schemaName, Object data) {
        List<String> problems = new ArrayList<>();
        check(schemaName, data, schemaName, problems);
        assertEquals(List.of(), problems, "跟 openapi.yaml 不一致");
    }

    @SuppressWarnings("unchecked")
    private void check(String schemaName, Object value, String path, List<String> problems) {
        Map<String, Object> schema = (Map<String, Object>) schemas.get(schemaName);
        Map<String, Object> props = (Map<String, Object>) schema.getOrDefault("properties", Map.of());
        Map<String, Object> obj = (Map<String, Object>) value;
        for (String required : (List<String>) schema.getOrDefault("required", List.of())) {
            if (!obj.containsKey(required)) {
                problems.add(path + "." + required + "：契約說一定要有，回應裡沒有");
            }
        }
        for (String key : obj.keySet()) {
            if (!props.containsKey(key)) {
                problems.add(path + "." + key + "：回應裡有，契約沒寫");
                continue;
            }
            Map<String, Object> prop = (Map<String, Object>) props.get(key);
            String ref = refName(prop);
            if (ref == null && prop.get("items") instanceof Map<?, ?> items) {
                ref = refName((Map<String, Object>) items);
            }
            if (ref != null && schemas.get(ref) instanceof Map<?, ?> s && ((Map<?, ?>) s).containsKey("properties")) {
                Object v = obj.get(key);
                if (v instanceof List<?> list) {
                    for (int i = 0; i < list.size(); i++) {
                        check(ref, list.get(i), path + "." + key + "[" + i + "]", problems);
                    }
                } else if (v instanceof Map<?, ?>) {
                    check(ref, v, path + "." + key, problems);
                }
            }
        }
    }

    private static String refName(Map<String, Object> prop) {
        Object ref = prop.get("$ref");
        return ref == null ? null : ref.toString().substring(ref.toString().lastIndexOf('/') + 1);
    }

    @Test
    @DisplayName("GET /api/cart 回應符合 Cart / CartItem")
    void cart() throws Exception {
        assertMatches("Cart", data(get("/api/cart")));
    }

    @Test
    @DisplayName("GET /api/products 回應符合 ProductPage / ProductListItem")
    void products() throws Exception {
        assertMatches("ProductPage", data(get("/api/products")));
    }

    @Test
    @DisplayName("GET /api/products/{id} 回應符合 ProductDetail / Variant")
    void productDetail() throws Exception {
        assertMatches("ProductDetail", data(get("/api/products/6")));
    }

    @Test
    @DisplayName("GET /api/categories 回應符合 Category")
    void categories() throws Exception {
        for (Object c : (List<?>) data(get("/api/categories"))) {
            assertMatches("Category", c);
        }
    }

    @Test
    @DisplayName("GET /api/orders、/api/orders/{orderNo} 回應符合 OrderSummary、OrderDetail / OrderItem")
    void orders() throws Exception {
        for (Object o : (List<?>) data(get("/api/orders"))) {
            assertMatches("OrderSummary", o);
        }
        assertMatches("OrderDetail", data(get("/api/orders/CS261214004217")));
    }

    @Test
    @DisplayName("POST /api/auth/login 回應符合 Login")
    void login() throws Exception {
        assertMatches("Login", data(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"user1@cornercafe.test\",\"password\":\"User1234\"}")));
    }
}
