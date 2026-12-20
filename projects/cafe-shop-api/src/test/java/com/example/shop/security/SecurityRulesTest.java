package com.example.shop.security;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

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

import com.example.shop.config.SecurityConfig;
import com.example.shop.controller.AuthController;
import com.example.shop.controller.CartController;
import com.example.shop.controller.CatalogController;
import com.example.shop.controller.EcpayController;
import com.example.shop.controller.OrderController;
import com.example.shop.controller.admin.AdminOrderController;
import com.example.shop.dto.RegisterRequest;
import com.example.shop.service.AdminOrderService;
import com.example.shop.service.AuthService;
import com.example.shop.service.CartService;
import com.example.shop.service.CategoryService;
import com.example.shop.service.OrderService;
import com.example.shop.service.PaymentService;
import com.example.shop.service.ProductService;

// 規格：specs/001-auth/spec.md 的權限表（AC-05～AC-09），加上錯誤回應的格式（contracts/openapi.yaml 的 AppResponse）
// 只啟動 Web 層與 Security，Service 全部用替身，不需要資料庫
@WebMvcTest(controllers = { AuthController.class, CartController.class, CatalogController.class,
        OrderController.class, EcpayController.class, AdminOrderController.class })
@Import({ SecurityConfig.class, JwtUtil.class, SecurityRulesTest.TestCache.class })
@TestPropertySource(properties = {
        "jwt.secret=test-secret-key-for-security-rules-at-least-32-bytes",
        "app.frontend-url=http://localhost:4200",
        "app.upload-dir=build/test-uploads" })
class SecurityRulesTest {

    // 主程式有 @EnableCaching，切片測試要給它一個最簡單的 CacheManager
    @TestConfiguration
    static class TestCache {
        @Bean
        CacheManager cacheManager() {
            return new ConcurrentMapCacheManager();
        }
    }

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
    @MockitoBean
    private AdminOrderService adminOrderService;

    @BeforeEach
    void accounts() {
        when(authService.loadUserByUsername("user1@cornercafe.test")).thenReturn(
                User.withUsername("user1@cornercafe.test").password("x").roles("USER").build());
        when(authService.loadUserByUsername("admin@cornercafe.test")).thenReturn(
                User.withUsername("admin@cornercafe.test").password("x").roles("ADMIN").build());
    }

    private String bearer(String email) {
        return "Bearer " + jwtUtil.generateToken(email);
    }

    @Test
    @DisplayName("AC-05（003-cart AC-12）沒帶 token 打會員 API：401")
    void noTokenIs401() throws Exception {
        mvc.perform(get("/api/cart")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/orders")).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("AC-06 一般會員打 /api/admin/**：403")
    void userCannotUseAdminApi() throws Exception {
        mvc.perform(get("/api/admin/orders").header("Authorization", bearer("user1@cornercafe.test")))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("AC-07 管理員打 /api/admin/**：200")
    void adminCanUseAdminApi() throws Exception {
        mvc.perform(get("/api/admin/orders").header("Authorization", bearer("admin@cornercafe.test")))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("AC-08 token 被改過（簽章對不上）：當作沒登入，401")
    void tamperedTokenIs401() throws Exception {
        String token = bearer("user1@cornercafe.test");
        String tampered = token.substring(0, token.length() - 2) + (token.endsWith("A") ? "BB" : "AA");
        mvc.perform(get("/api/cart").header("Authorization", tampered)).andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("AC-09 公開的 API 不用 token：商品、分類、綠界的付款通知")
    void publicEndpoints() throws Exception {
        mvc.perform(get("/api/products")).andExpect(status().isOk());
        mvc.perform(get("/api/categories")).andExpect(status().isOk());
        when(paymentService.handleNotify(any())).thenReturn("1|OK");
        mvc.perform(post("/api/payments/ecpay/notify").param("MerchantTradeNo", "CS2612141530001234"))
                .andExpect(status().isOk())
                .andExpect(content().string("1|OK"));
    }

    @Test
    @DisplayName("AC-02 註冊時偷塞 \"role\": \"ADMIN\"：這個欄位根本收不進來")
    void roleInRegisterBodyIsIgnored() throws Exception {
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("""
                {"name":"阿駭","email":"hacker@cornercafe.test","password":"Secret123","role":"ADMIN"}
                """)).andExpect(status().isOk());
        verify(authService).register(new RegisterRequest("阿駭", "hacker@cornercafe.test", "Secret123", null));
    }

    @Test
    @DisplayName("錯誤回應照契約：{ code, message, data: null }，訊息一字不差")
    void validationErrorFollowsContract() throws Exception {
        mvc.perform(post("/api/cart/items").header("Authorization", bearer("user1@cornercafe.test"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"variantId\":11,\"quantity\":11}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value(400))
                .andExpect(jsonPath("$.message").value("每個規格最多 10 件"))
                .andExpect(jsonPath("$.data").doesNotExist());
        verify(cartService, never()).add(anyString(), any());
    }

    @Test
    @DisplayName("003-cart AC-13 改數量成 11：400，同一個訊息")
    void updateQuantityOverTen() throws Exception {
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/cart/items/11")
                .header("Authorization", bearer("user1@cornercafe.test"))
                .contentType(MediaType.APPLICATION_JSON).content("{\"quantity\":11}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("每個規格最多 10 件"));
    }

    @Test
    @DisplayName("結帳的收件手機不是 09 開頭 10 碼：400，手機格式不正確")
    void checkoutPhone() throws Exception {
        mvc.perform(post("/api/orders").header("Authorization", bearer("user1@cornercafe.test"))
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"receiverName":"王小明","receiverPhone":"0212345678","receiverAddress":"台北市"}
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("手機格式不正確"));
    }
}
