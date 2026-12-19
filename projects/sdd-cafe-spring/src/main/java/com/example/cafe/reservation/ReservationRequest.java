package com.example.cafe.reservation;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * POST /api/reservations 的請求內容（spec §6）。
 * <p>
 * 姓名、手機、人數、備註用 Bean Validation 檢查（spec §7）；
 * 日期、時段跟「今天」有關，由 {@link ReservationRules} 檢查。
 * <p>
 * {@code people} 用 {@link BigDecimal}，這樣 2.5 能進到欄位檢查、回「人數請填 1～8 的整數」，
 * 而不是在 JSON 解析時就失敗（plan §3）。
 */
public record ReservationRequest(

        @NotNull(message = ReservationRequest.NAME_INVALID)
        @Pattern(regexp = "\\s*\\S(?:.{0,18}\\S)?\\s*", flags = Pattern.Flag.DOTALL,
                message = ReservationRequest.NAME_INVALID)
        String name,

        @NotNull(message = ReservationRequest.PHONE_INVALID)
        @Pattern(regexp = "09\\d{8}", message = ReservationRequest.PHONE_INVALID)
        String phone,

        String reserveDate,

        String reserveTime,

        // spec §7 表格：人數的錯誤訊息是「一次最多預約 8 位」；小於 1 或不是整數另用「人數請填 1～8 的整數」。
        @NotNull(message = ReservationRequest.PEOPLE_TOO_MANY)
        @Digits(integer = Integer.MAX_VALUE, fraction = 0, message = ReservationRequest.PEOPLE_NOT_INTEGER)
        @DecimalMin(value = "1", message = ReservationRequest.PEOPLE_NOT_INTEGER)
        @DecimalMax(value = "8", message = ReservationRequest.PEOPLE_TOO_MANY)
        BigDecimal people,

        @Size(max = 200, message = ReservationRequest.NOTE_TOO_LONG)
        String note) {

    // 錯誤訊息：跟 spec §7 一字不差。
    public static final String NAME_INVALID = "請輸入姓名（1～20 字）";
    public static final String PHONE_INVALID = "手機格式不正確";
    public static final String PEOPLE_TOO_MANY = "一次最多預約 8 位";
    public static final String PEOPLE_NOT_INTEGER = "人數請填 1～8 的整數";
    public static final String NOTE_TOO_LONG = "備註最多 200 字";
}
