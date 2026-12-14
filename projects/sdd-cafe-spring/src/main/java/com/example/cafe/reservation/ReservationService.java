package com.example.cafe.reservation;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.cafe.common.FieldValidationException;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;

/**
 * 新增訂位：先做 spec §7 的全部檢查（Bean Validation + {@link ReservationRules}），
 * 有錯就把<strong>所有</strong>錯的欄位一起丟出去；全部通過才存進資料庫。
 */
@Service
public class ReservationService {

    /** {@code fields} 的順序跟請求欄位一致。 */
    private static final List<String> FIELD_ORDER =
            List.of("name", "phone", "reserveDate", "reserveTime", "people", "note");

    private final ReservationRepository repository;
    private final Validator validator;
    private final Clock clock;

    public ReservationService(ReservationRepository repository, Validator validator, Clock clock) {
        this.repository = repository;
        this.validator = validator;
        this.clock = clock;
    }

    @Transactional
    public Reservation create(ReservationRequest request) {
        Map<String, String> errors = validate(request);
        if (!errors.isEmpty()) {
            throw new FieldValidationException(errors);
        }
        return repository.save(new Reservation(
                request.name(),
                request.phone(),
                LocalDate.parse(request.reserveDate()),
                LocalTime.parse(request.reserveTime()),
                request.people().intValueExact(),
                request.note(),
                LocalDateTime.now(clock)));
    }

    /** 欄位 → 錯誤訊息（每欄一個）；空的表示全部通過。 */
    Map<String, String> validate(ReservationRequest request) {
        Map<String, Set<String>> messages = new HashMap<>();
        for (ConstraintViolation<ReservationRequest> v : validator.validate(request)) {
            messages.computeIfAbsent(v.getPropertyPath().toString(), k -> new HashSet<>()).add(v.getMessage());
        }

        LocalDate today = LocalDate.now(clock);
        ReservationRules.checkDate(request.reserveDate(), today)
                .ifPresent(m -> messages.computeIfAbsent("reserveDate", k -> new HashSet<>()).add(m));
        ReservationRules.checkTime(request.reserveTime())
                .ifPresent(m -> messages.computeIfAbsent("reserveTime", k -> new HashSet<>()).add(m));

        Map<String, String> result = new LinkedHashMap<>();
        for (String field : FIELD_ORDER) {
            Set<String> fieldMessages = messages.get(field);
            if (fieldMessages != null) {
                result.put(field, pickOne(fieldMessages));
            }
        }
        return result;
    }

    /**
     * 同一欄有好幾條規則沒過時只回一個訊息。
     * 人數「不是整數」（例如 9.5）同時也會超過上限，spec §7 規定不是整數用「人數請填 1～8 的整數」。
     */
    private static String pickOne(Set<String> fieldMessages) {
        if (fieldMessages.contains(ReservationRequest.PEOPLE_NOT_INTEGER)) {
            return ReservationRequest.PEOPLE_NOT_INTEGER;
        }
        return fieldMessages.iterator().next();
    }
}
