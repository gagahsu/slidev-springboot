package com.example.cafe.reservation;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;

/**
 * spec §7 的日期、時段規則。純 Java，「今天」由呼叫端傳入（plan §2、§3）。
 * 回傳 {@code Optional.empty()} 表示通過，否則是該欄的錯誤訊息。
 */
public final class ReservationRules {

    // 錯誤訊息：跟 spec §7 一字不差。
    public static final String DATE_OUT_OF_RANGE = "只能預約今天起 30 天內的日期";
    public static final String DATE_MONDAY_CLOSED = "週一公休，請選擇其他日期";
    public static final String TIME_INVALID = "請選擇營業時段";

    /** 可以預約到「今天 + 30 天」（含）。 */
    static final int MAX_DAYS_AHEAD = 30;

    /** 10:00～19:30，每 30 分鐘一個，共 20 個。 */
    public static final List<String> TIME_SLOTS = Stream
            .iterate(LocalTime.of(10, 0), t -> !t.isAfter(LocalTime.of(19, 30)), t -> t.plusMinutes(30))
            .map(t -> t.format(DateTimeFormatter.ofPattern("HH:mm")))
            .toList();

    private ReservationRules() {
    }

    /**
     * 日期：必填、{@code YYYY-MM-DD}、今天～今天 + 30 天、不能是星期一。
     * 超出範圍又剛好是週一，只回範圍的訊息。
     */
    public static Optional<String> checkDate(String reserveDate, LocalDate today) {
        LocalDate date;
        try {
            date = LocalDate.parse(reserveDate == null ? "" : reserveDate); // ISO_LOCAL_DATE，嚴格解析
        } catch (DateTimeParseException e) {
            return Optional.of(DATE_OUT_OF_RANGE);
        }
        if (date.isBefore(today) || date.isAfter(today.plusDays(MAX_DAYS_AHEAD))) {
            return Optional.of(DATE_OUT_OF_RANGE);
        }
        if (date.getDayOfWeek() == DayOfWeek.MONDAY) {
            return Optional.of(DATE_MONDAY_CLOSED);
        }
        return Optional.empty();
    }

    /** 時段：必填，而且必須是 {@link #TIME_SLOTS} 其中一個（{@code HH:mm}）。 */
    public static Optional<String> checkTime(String reserveTime) {
        return TIME_SLOTS.contains(reserveTime) ? Optional.empty() : Optional.of(TIME_INVALID);
    }
}
