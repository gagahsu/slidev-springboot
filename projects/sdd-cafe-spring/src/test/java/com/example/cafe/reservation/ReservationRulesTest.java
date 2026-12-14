package com.example.cafe.reservation;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** spec §7 的日期、時段規則（純 Java，today 由參數傳入）。 */
class ReservationRulesTest {

    /** spec §8 舉例用的「今天」（星期一）。 */
    private static final LocalDate SPEC_TODAY = LocalDate.of(2026, 12, 14);

    private static final String DATE_RANGE = "只能預約今天起 30 天內的日期";
    private static final String MONDAY_CLOSED = "週一公休，請選擇其他日期";
    private static final String TIME_INVALID = "請選擇營業時段";

    // ---- 日期 ----

    @Test
    @DisplayName("AC-06 日期：今天可以（今天 = 2026-12-15 星期二）")
    void todayIsAllowed() {
        assertThat(ReservationRules.checkDate("2026-12-15", LocalDate.of(2026, 12, 15))).isEmpty();
    }

    @Test
    @DisplayName("AC-07 日期：第 30 天可以（2027-01-13）")
    void day30IsAllowed() {
        assertThat(ReservationRules.checkDate("2027-01-13", SPEC_TODAY)).isEmpty();
    }

    @Test
    @DisplayName("AC-08 日期：第 31 天不行（2027-01-14）")
    void day31IsRejected() {
        assertThat(ReservationRules.checkDate("2027-01-14", SPEC_TODAY)).contains(DATE_RANGE);
    }

    @Test
    @DisplayName("AC-09 日期：昨天不行（2026-12-13）")
    void yesterdayIsRejected() {
        assertThat(ReservationRules.checkDate("2026-12-13", SPEC_TODAY)).contains(DATE_RANGE);
    }

    @Test
    @DisplayName("AC-14 週一公休：2026-12-21（一）")
    void mondayIsRejected() {
        assertThat(ReservationRules.checkDate("2026-12-21", SPEC_TODAY)).contains(MONDAY_CLOSED);
    }

    @Test
    @DisplayName("§7 日期超出範圍又剛好是週一：只顯示範圍訊息（2027-01-18 是週一）")
    void outOfRangeMondayShowsRangeMessageOnly() {
        assertThat(ReservationRules.checkDate("2027-01-18", SPEC_TODAY)).contains(DATE_RANGE);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "   ", "2026/12/20", "2026-02-30", "abc"})
    @DisplayName("§7 日期必填、格式不對：用日期欄的訊息")
    void missingOrMalformedDate(String value) {
        assertThat(ReservationRules.checkDate(value, SPEC_TODAY)).contains(DATE_RANGE);
    }

    @Test
    @DisplayName("§7 日期必填：null 用日期欄的訊息")
    void nullDate() {
        assertThat(ReservationRules.checkDate(null, SPEC_TODAY)).contains(DATE_RANGE);
    }

    // ---- 時段 ----

    @ParameterizedTest
    @ValueSource(strings = {"20:00", "10:15"})
    @DisplayName("AC-10 時段：20:00 或 10:15 不行")
    void invalidTimes(String value) {
        assertThat(ReservationRules.checkTime(value)).contains(TIME_INVALID);
    }

    @ParameterizedTest
    @ValueSource(strings = {"10:00", "10:30", "18:30", "19:30"})
    @DisplayName("§7 時段：營業時段內、整點或半點可以")
    void validTimes(String value) {
        assertThat(ReservationRules.checkTime(value)).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "09:30", "9:30", "10:00:00", "07:00"})
    @DisplayName("§7 時段：空白、營業時間外、格式不對都不行")
    void otherInvalidTimes(String value) {
        assertThat(ReservationRules.checkTime(value)).contains(TIME_INVALID);
    }

    @Test
    @DisplayName("§7 時段必填：null 不行")
    void nullTime() {
        assertThat(ReservationRules.checkTime(null)).contains(TIME_INVALID);
    }

    @Test
    @DisplayName("§7 時段共 20 個：10:00～19:30")
    void exactlyTwentySlots() {
        assertThat(ReservationRules.TIME_SLOTS).hasSize(20).startsWith("10:00").endsWith("19:30");
    }
}
