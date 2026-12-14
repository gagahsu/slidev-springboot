package com.example.shop.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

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
import com.example.shop.dto.CheckoutRequest;
import com.example.shop.entity.CartItem;
import com.example.shop.entity.Order;
import com.example.shop.entity.OrderItem;
import com.example.shop.entity.OrderStatus;
import com.example.shop.entity.ProductVariant;
import com.example.shop.exception.BizException;
import com.example.shop.repository.CartItemRepository;
import com.example.shop.repository.OrderRepository;
import com.example.shop.repository.ProductVariantRepository;
import com.example.shop.vo.OrderDetailVO;

// 規格：specs/004-orders/spec.md。交易與兩人搶最後一件要連真的資料庫，放在 integration/OversellIT
@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

    private static final String EMAIL = "user1@cornercafe.test";
    private static final CheckoutRequest RECEIVER =
            new CheckoutRequest("王小明", "0912345678", "台北市中正區轉角路 1 號", null);

    @Mock
    private OrderRepository orderRepository;

    @Mock
    private CartItemRepository cartItemRepository;

    @Mock
    private ProductVariantRepository variantRepository;

    @Mock
    private UserService userService;

    @InjectMocks
    private OrderService orderService;

    @BeforeEach
    void setUp() {
        lenient().when(userService.current(EMAIL)).thenReturn(Fixtures.user(1, EMAIL));
        lenient().when(userService.current("user2@cornercafe.test")).thenReturn(Fixtures.user(2, "user2@cornercafe.test"));
    }

    private void cart(ProductVariant v, int quantity) {
        CartItem item = new CartItem();
        item.setUserId(1);
        item.setVariant(v);
        item.setQuantity(quantity);
        when(cartItemRepository.findByUserIdOrderById(1)).thenReturn(List.of(item));
    }

    private Order order(String orderNo, int userId, OrderStatus status) {
        Order o = new Order();
        o.setOrderNo(orderNo);
        o.setUserId(userId);
        o.setStatus(status);
        OrderItem item = new OrderItem();
        item.setVariantId(11);
        item.setQuantity(2);
        o.getItems().add(item);
        when(orderRepository.findByOrderNo(orderNo)).thenReturn(Optional.of(o));
        return o;
    }

    @Test
    @DisplayName("AC-01 購物車是空的：400，不建立訂單")
    void emptyCart() {
        when(cartItemRepository.findByUserIdOrderById(1)).thenReturn(List.of());
        BizException ex = assertThrows(BizException.class, () -> orderService.create(EMAIL, RECEIVER));
        assertEquals("購物車是空的", ex.getMessage());
        verify(orderRepository, never()).save(any());
    }

    @Test
    @DisplayName("AC-02 金額由後端用資料庫的價格計算：450 × 2 = 900，未滿千加運費 80")
    void amountsComeFromDatabase() {
        cart(Fixtures.onSale(11, 450, 20), 2);
        when(variantRepository.decreaseStock(11, 2)).thenReturn(1);
        OrderDetailVO o = orderService.create(EMAIL, RECEIVER);
        assertEquals(900, o.itemsAmount());
        assertEquals(80, o.shippingFee());
        assertEquals(980, o.totalAmount());
        assertEquals("PENDING_PAYMENT", o.status());
    }

    @Test
    @DisplayName("AC-03 明細存下單當時的快照：商品名稱、規格名稱、單價")
    void itemsAreSnapshots() {
        ProductVariant v = Fixtures.onSale(11, 450, 20);
        cart(v, 1);
        when(variantRepository.decreaseStock(11, 1)).thenReturn(1);
        OrderDetailVO o = orderService.create(EMAIL, RECEIVER);
        v.setPrice(999);                       // 下單之後改價、改名
        v.getProduct().setName("改過的名字");
        assertEquals("衣索比亞 耶加雪菲", o.items().get(0).productName());
        assertEquals("半磅 / 淺焙", o.items().get(0).variantName());
        assertEquals(450, o.items().get(0).unitPrice());
    }

    @Test
    @DisplayName("AC-04 庫存扣不下去：409，不清空購物車也不存訂單（交易會整個復原）")
    void stockNotEnough() {
        cart(Fixtures.onSale(11, 450, 1), 2);
        when(variantRepository.decreaseStock(11, 2)).thenReturn(0);
        BizException ex = assertThrows(BizException.class, () -> orderService.create(EMAIL, RECEIVER));
        assertEquals(RspCode.STOCK_NOT_ENOUGH, ex.getRspCode());
        verify(orderRepository, never()).save(any());
        verify(cartItemRepository, never()).deleteByUserId(anyInt());
    }

    @Test
    @DisplayName("AC-06 下單成功後清空這位會員的購物車")
    void clearsCart() {
        cart(Fixtures.onSale(11, 450, 20), 1);
        when(variantRepository.decreaseStock(11, 1)).thenReturn(1);
        orderService.create(EMAIL, RECEIVER);
        verify(cartItemRepository).deleteByUserId(1);
    }

    @Test
    @DisplayName("AC-07 客人取消待付款的訂單：變成已取消，庫存加回去")
    void customerCancelsPending() {
        Order o = order("CS261214000001", 1, OrderStatus.PENDING_PAYMENT);
        orderService.cancelByCustomer(EMAIL, "CS261214000001");
        assertEquals(OrderStatus.CANCELLED, o.getStatus());
        assertEquals("客人取消", o.getCancelReason());
        verify(variantRepository).increaseStock(11, 2);
    }

    @Test
    @DisplayName("AC-08 已付款的訂單客人不能取消：409")
    void customerCannotCancelPaid() {
        order("CS261214000002", 1, OrderStatus.PAID);
        BizException ex = assertThrows(BizException.class,
                () -> orderService.cancelByCustomer(EMAIL, "CS261214000002"));
        assertEquals(RspCode.ORDER_STATUS_ERROR, ex.getRspCode());
        verify(variantRepository, never()).increaseStock(anyInt(), anyInt());
    }

    @Test
    @DisplayName("AC-09 查別人的訂單：404，不透露這張訂單存在")
    void otherUsersOrderIsNotFound() {
        order("CS261214000003", 1, OrderStatus.PAID);
        BizException ex = assertThrows(BizException.class,
                () -> orderService.myOrder("user2@cornercafe.test", "CS261214000003"));
        assertEquals(RspCode.NOT_FOUND, ex.getRspCode());
    }
}
