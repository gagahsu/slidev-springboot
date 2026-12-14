package com.example.shop.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import com.example.shop.entity.Order;
import com.example.shop.entity.OrderStatus;
import com.example.shop.entity.Payment;
import com.example.shop.payment.EcpayCheckMac;
import com.example.shop.payment.EcpayProperties;
import com.example.shop.repository.PaymentRepository;

// 規格：specs/005-ecpay/spec.md 的「付款結果通知」（AC-02～AC-08）
@ExtendWith(MockitoExtension.class)
class PaymentNotifyTest {

    private static final String HASH_KEY = "pwFHCqoQZGmho4w6";
    private static final String HASH_IV = "EkRm7iFT261dpevs";

    @Mock
    private PaymentRepository paymentRepository;

    @Mock
    private OrderService orderService;

    @Spy
    private EcpayProperties ecpay = new EcpayProperties("3002607", HASH_KEY, HASH_IV, "https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5", null, "https://example.test/notify", "https://example.test/result");

    @InjectMocks
    private PaymentService paymentService;

    private Payment payment;
    private Order order;

    @BeforeEach
    void setUp() {
        order = new Order();
        order.setId(7);
        order.setOrderNo("CS261214000007");
        order.setStatus(OrderStatus.PENDING_PAYMENT);
        payment = new Payment();
        payment.setOrderId(7);
        payment.setMerchantTradeNo("CS2612141530001234");
        payment.setAmount(980);
        payment.setStatus(Payment.PENDING);
        lenient().when(paymentRepository.findByMerchantTradeNo("CS2612141530001234")).thenReturn(Optional.of(payment));
        lenient().when(orderService.findById(7)).thenReturn(order);
    }

    // 綠界送來的通知：先填欄位，最後用 HashKey / HashIV 算出正確的 CheckMacValue
    private Map<String, String> notify(String tradeAmt, String rtnCode, String simulatePaid) {
        Map<String, String> p = new LinkedHashMap<>();
        p.put("MerchantID", "3002607");
        p.put("MerchantTradeNo", "CS2612141530001234");
        p.put("RtnCode", rtnCode);
        p.put("RtnMsg", "1".equals(rtnCode) ? "交易成功" : "交易失敗");
        p.put("TradeNo", "2612141530123456");
        p.put("TradeAmt", tradeAmt);
        p.put("PaymentDate", "2026/12/14 15:31:02");
        p.put("PaymentType", "Credit_CreditCard");
        p.put("TradeDate", "2026/12/14 15:30:00");
        p.put("SimulatePaid", simulatePaid);
        p.put("CheckMacValue", EcpayCheckMac.compute(p, HASH_KEY, HASH_IV));
        return p;
    }

    @Test
    @DisplayName("AC-02 正確的成功通知：付款與訂單都變成已付款，回應 1|OK")
    void success() {
        assertEquals("1|OK", paymentService.handleNotify(notify("980", "1", "0")));
        assertEquals(Payment.PAID, payment.getStatus());
        assertEquals(OrderStatus.PAID, order.getStatus());
        assertEquals("2612141530123456", payment.getTradeNo());
    }

    @Test
    @DisplayName("AC-03 通知被竄改（改了金額沒重算檢查碼）：拒絕，什麼都不改")
    void tamperedIsRejected() {
        Map<String, String> p = notify("980", "1", "0");
        p.put("TradeAmt", "1");
        assertEquals("0|CheckMacValue Error", paymentService.handleNotify(p));
        assertEquals(Payment.PENDING, payment.getStatus());
        assertEquals(OrderStatus.PENDING_PAYMENT, order.getStatus());
        verify(paymentRepository, never()).findByMerchantTradeNo("CS2612141530001234");
    }

    @Test
    @DisplayName("AC-04 同一筆通知重送：直接回 1|OK，不重複處理")
    void duplicateIsIgnored() {
        payment.setStatus(Payment.PAID);
        order.setStatus(OrderStatus.SHIPPED);   // 已經往下走了，重送也不能把它改回去
        assertEquals("1|OK", paymentService.handleNotify(notify("980", "1", "0")));
        assertEquals(OrderStatus.SHIPPED, order.getStatus());
        verify(orderService, never()).findById(7);
    }

    @Test
    @DisplayName("AC-05 檢查碼正確但金額跟付款紀錄不同：拒絕")
    void amountMismatch() {
        assertEquals("0|Amount Error", paymentService.handleNotify(notify("1", "1", "0")));
        assertEquals(Payment.PENDING, payment.getStatus());
        assertEquals(OrderStatus.PENDING_PAYMENT, order.getStatus());
    }

    @Test
    @DisplayName("AC-06 綠界後台的模擬通知（SimulatePaid=1）：記錄下來，但不改訂單")
    void simulatedNotifyDoesNotPay() {
        assertEquals("1|OK", paymentService.handleNotify(notify("980", "1", "1")));
        assertTrue(payment.getSimulatePaid());
        assertEquals(Payment.PENDING, payment.getStatus());
        assertEquals(OrderStatus.PENDING_PAYMENT, order.getStatus());
    }

    @Test
    @DisplayName("AC-07 付款失敗（RtnCode 不是 1）：付款記為失敗，訂單仍可重新付款")
    void failedPayment() {
        assertEquals("1|OK", paymentService.handleNotify(notify("980", "10100248", "0")));
        assertEquals(Payment.FAILED, payment.getStatus());
        assertEquals(OrderStatus.PENDING_PAYMENT, order.getStatus());
    }

    @Test
    @DisplayName("AC-09 同一張訂單付兩次：兩筆付款紀錄，MerchantTradeNo 不同、18 碼英數字")
    void eachPaymentGetsNewTradeNo() {
        order.setTotalAmount(980);
        when(orderService.findOwn("user1@cornercafe.test", "CS261214000007")).thenReturn(order);
        when(paymentRepository.save(org.mockito.ArgumentMatchers.any(Payment.class))).thenAnswer(inv -> inv.getArgument(0));
        String first = paymentService.createEcpayForm("user1@cornercafe.test", "CS261214000007").fields().get("MerchantTradeNo");
        String second = first;
        for (int i = 0; i < 20 && second.equals(first); i++) {   // 同一秒內也要不同（靠 4 碼亂數）
            second = paymentService.createEcpayForm("user1@cornercafe.test", "CS261214000007").fields().get("MerchantTradeNo");
        }
        org.junit.jupiter.api.Assertions.assertNotEquals(first, second);
        assertTrue(first.matches("CS\\d{16}"), first);
    }

    @Test
    @DisplayName("AC-10 已付款的訂單再按付款：409")
    void paidOrderCannotPayAgain() {
        order.setStatus(OrderStatus.PAID);
        when(orderService.findOwn("user1@cornercafe.test", "CS261214000007")).thenReturn(order);
        com.example.shop.exception.BizException ex = org.junit.jupiter.api.Assertions.assertThrows(
                com.example.shop.exception.BizException.class,
                () -> paymentService.createEcpayForm("user1@cornercafe.test", "CS261214000007"));
        assertEquals(com.example.shop.common.RspCode.ORDER_STATUS_ERROR, ex.getRspCode());
    }

    @Test
    @DisplayName("AC-08 訂單已逾時取消，付款才到：付款記為已付款，訂單維持已取消，交給人工處理")
    void paidAfterCancelled() {
        order.setStatus(OrderStatus.CANCELLED);
        assertEquals("1|OK", paymentService.handleNotify(notify("980", "1", "0")));
        assertEquals(Payment.PAID, payment.getStatus());
        assertEquals(OrderStatus.CANCELLED, order.getStatus());
    }
}
