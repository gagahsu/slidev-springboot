package com.example.cafe.reservation;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;

/** spec §7 中用 Bean Validation 檢查的欄位：姓名、手機、人數、備註。 */
class ReservationRequestValidationTest {

    private static ValidatorFactory factory;
    private static Validator validator;

    @BeforeAll
    static void setUp() {
        factory = Validation.buildDefaultValidatorFactory();
        validator = factory.getValidator();
    }

    @AfterAll
    static void tearDown() {
        factory.close();
    }

    /** AC-02 的資料：全部正確。 */
    private static ReservationRequest valid() {
        return new ReservationRequest("王小明", "0912345678", "2026-12-20", "18:30", new BigDecimal("4"), "靠窗");
    }

    private static ReservationRequest withPhone(String phone) {
        var r = valid();
        return new ReservationRequest(r.name(), phone, r.reserveDate(), r.reserveTime(), r.people(), r.note());
    }

    private static ReservationRequest withPeople(String people) {
        var r = valid();
        return new ReservationRequest(r.name(), r.phone(), r.reserveDate(), r.reserveTime(),
                people == null ? null : new BigDecimal(people), r.note());
    }

    private static ReservationRequest withName(String name) {
        var r = valid();
        return new ReservationRequest(name, r.phone(), r.reserveDate(), r.reserveTime(), r.people(), r.note());
    }

    private static ReservationRequest withNote(String note) {
        var r = valid();
        return new ReservationRequest(r.name(), r.phone(), r.reserveDate(), r.reserveTime(), r.people(), note);
    }

    /** 欄位 → 該欄所有錯誤訊息。 */
    private static Map<String, Set<String>> errors(ReservationRequest request) {
        Map<String, Set<String>> result = new HashMap<>();
        for (ConstraintViolation<ReservationRequest> v : validator.validate(request)) {
            result.computeIfAbsent(v.getPropertyPath().toString(), k -> new HashSet<>()).add(v.getMessage());
        }
        return result;
    }

    @Test
    @DisplayName("AC-02 正確的資料沒有欄位錯誤")
    void validRequestHasNoErrors() {
        assertThat(errors(valid())).isEmpty();
    }

    // ---- 手機 ----

    @ParameterizedTest
    @ValueSource(strings = {"912345678", "0812345678"})
    @DisplayName("AC-03 手機格式：9 碼或不是 09 開頭")
    void invalidPhone(String phone) {
        assertThat(errors(withPhone(phone))).containsOnlyKeys("phone");
        assertThat(errors(withPhone(phone)).get("phone")).containsExactly("手機格式不正確");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "09123456789", "09-2345678", "０９１２３４５６７８"})
    @DisplayName("§7 手機：空白、11 碼、有符號、全形數字都不行")
    void otherInvalidPhones(String phone) {
        assertThat(errors(withPhone(phone)).get("phone")).containsExactly("手機格式不正確");
    }

    @Test
    @DisplayName("§7 手機必填")
    void nullPhone() {
        assertThat(errors(withPhone(null)).get("phone")).containsExactly("手機格式不正確");
    }

    // ---- 人數 ----

    @Test
    @DisplayName("AC-04 人數上限：9 位")
    void tooManyPeople() {
        assertThat(errors(withPeople("9"))).containsOnlyKeys("people");
        assertThat(errors(withPeople("9")).get("people")).containsExactly("一次最多預約 8 位");
    }

    @ParameterizedTest
    @ValueSource(strings = {"0", "2.5"})
    @DisplayName("AC-05 人數下限：0 或 2.5")
    void notPositiveIntegerPeople(String people) {
        assertThat(errors(withPeople(people))).containsOnlyKeys("people");
        assertThat(errors(withPeople(people)).get("people")).containsExactly("人數請填 1～8 的整數");
    }

    @ParameterizedTest
    @ValueSource(strings = {"1", "8"})
    @DisplayName("§7 人數 1～8 可以")
    void validPeople(String people) {
        assertThat(errors(withPeople(people))).isEmpty();
    }

    @Test
    @DisplayName("§7 人數負數：人數請填 1～8 的整數")
    void negativePeople() {
        assertThat(errors(withPeople("-1")).get("people")).containsExactly("人數請填 1～8 的整數");
    }

    // ---- 姓名 ----

    @ParameterizedTest
    @ValueSource(strings = {"", "   ", "王小明王小明王小明王小明王小明王小明王小明"})
    @DisplayName("§7 姓名：空白或超過 20 字不行")
    void invalidName(String name) {
        assertThat(errors(withName(name)).get("name")).containsExactly("請輸入姓名（1～20 字）");
    }

    @Test
    @DisplayName("§7 姓名必填")
    void nullName() {
        assertThat(errors(withName(null)).get("name")).containsExactly("請輸入姓名（1～20 字）");
    }

    @ParameterizedTest
    @ValueSource(strings = {"王", "  王小明  ", "王小明王小明王小明王小明王小明王小明王小", "  王小明王小明王小明王小明王小明王小明王小  "})
    @DisplayName("§7 姓名：去掉前後空白後 1～20 字可以")
    void validName(String name) {
        assertThat(errors(withName(name))).isEmpty();
    }

    // ---- 備註 ----

    @Test
    @DisplayName("§7 備註選填：null、200 字可以")
    void validNote() {
        assertThat(errors(withNote(null))).isEmpty();
        assertThat(errors(withNote("備".repeat(200)))).isEmpty();
    }

    @Test
    @DisplayName("§7 備註最多 200 字：201 字不行")
    void tooLongNote() {
        assertThat(errors(withNote("備".repeat(201))).get("note")).containsExactly("備註最多 200 字");
    }

    // ---- 多欄 ----

    @Test
    @DisplayName("AC-11 多欄同時錯：手機 123、人數 9，兩欄都列出")
    void multipleFieldErrors() {
        var r = valid();
        var request = new ReservationRequest(r.name(), "123", r.reserveDate(), r.reserveTime(), new BigDecimal("9"), r.note());
        Map<String, Set<String>> errors = errors(request);
        assertThat(errors).containsOnlyKeys("phone", "people");
        assertThat(errors.get("phone")).containsExactly("手機格式不正確");
        assertThat(errors.get("people")).containsExactly("一次最多預約 8 位");
    }
}
