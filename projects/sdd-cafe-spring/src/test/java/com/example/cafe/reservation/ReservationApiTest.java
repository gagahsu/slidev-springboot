package com.example.cafe.reservation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.aMapWithSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

/** POST /api/reservations（spec §6、§7；plan §3、§4）。「今天」固定為 2026-12-15（星期二）。 */
@SpringBootTest
@AutoConfigureMockMvc
class ReservationApiTest {

    private static final ZoneId TAIPEI = ZoneId.of("Asia/Taipei");

    @TestConfiguration
    static class FixedClockConfig {
        @Bean
        @Primary
        Clock fixedClock() {
            return Clock.fixed(LocalDate.of(2026, 12, 15).atStartOfDay(TAIPEI).toInstant(), TAIPEI);
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ReservationRepository repository;

    private ResultActions postJson(String json) throws Exception {
        return mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    /** spec §6 的請求範例（= AC-02 的資料），可替換單一欄位的原始 JSON 值。 */
    private static String body(String phone, String reserveDate, String reserveTime, String people) {
        return """
                { "name": "王小明", "phone": %s, "reserveDate": %s, "reserveTime": %s, "people": %s, "note": "靠窗" }
                """.formatted(phone, reserveDate, reserveTime, people);
    }

    private static String valid() {
        return body("\"0912345678\"", "\"2026-12-20\"", "\"18:30\"", "4");
    }

    // ---- 成功 ----

    @Test
    @DisplayName("AC-02 成功訂位：201，回傳含 id，資料庫多一筆")
    void createReservation() throws Exception {
        long before = repository.count();

        postJson(valid())
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(notNullValue()))
                .andExpect(jsonPath("$.name").value("王小明"))
                .andExpect(jsonPath("$.phone").value("0912345678"))
                .andExpect(jsonPath("$.reserveDate").value("2026-12-20"))
                .andExpect(jsonPath("$.reserveTime").value("18:30"))
                .andExpect(jsonPath("$.people").value(4))
                .andExpect(jsonPath("$.note").value("靠窗"));

        assertThat(repository.count()).isEqualTo(before + 1);
    }

    // ---- 後端有擋 ----

    @ParameterizedTest
    @ValueSource(strings = {"912345678", "0812345678"})
    @DisplayName("AC-12 繞過前端直接送 AC-03 的資料：400，fields 只有 phone，沒有存進資料庫")
    void backendRejectsInvalidPhone(String phone) throws Exception {
        long before = repository.count();

        postJson(body("\"" + phone + "\"", "\"2026-12-20\"", "\"18:30\"", "4"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("資料格式不正確"))
                .andExpect(jsonPath("$.fields", aMapWithSize(1)))
                .andExpect(jsonPath("$.fields.phone").value("手機格式不正確"));

        assertThat(repository.count()).isEqualTo(before);
    }

    @Test
    @DisplayName("AC-11 多欄同時錯（API）：手機 123、人數 9，fields 同時有 phone 和 people")
    void multipleFieldErrors() throws Exception {
        postJson(body("\"123\"", "\"2026-12-20\"", "\"18:30\"", "9"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("資料格式不正確"))
                .andExpect(jsonPath("$.fields", aMapWithSize(2)))
                .andExpect(jsonPath("$.fields.phone").value("手機格式不正確"))
                .andExpect(jsonPath("$.fields.people").value("一次最多預約 8 位"));
    }

    @Test
    @DisplayName("AC-05 人數 2.5（API）：400 的 fields.people，不是 JSON 解析錯誤")
    void fractionalPeople() throws Exception {
        postJson(body("\"0912345678\"", "\"2026-12-20\"", "\"18:30\"", "2.5"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields", aMapWithSize(1)))
                .andExpect(jsonPath("$.fields.people").value("人數請填 1～8 的整數"));
    }

    @Test
    @DisplayName("§7 人數 9.5：不是整數，用「人數請填 1～8 的整數」")
    void fractionalPeopleOverLimit() throws Exception {
        postJson(body("\"0912345678\"", "\"2026-12-20\"", "\"18:30\"", "9.5"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields", aMapWithSize(1)))
                .andExpect(jsonPath("$.fields.people").value("人數請填 1～8 的整數"));
    }

    @Test
    @DisplayName("AC-14 週一公休（API）：2026-12-21")
    void mondayRejected() throws Exception {
        postJson(body("\"0912345678\"", "\"2026-12-21\"", "\"18:30\"", "4"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields", aMapWithSize(1)))
                .andExpect(jsonPath("$.fields.reserveDate").value("週一公休，請選擇其他日期"));
    }

    @Test
    @DisplayName("AC-08 日期第 31 天（API）：今天 2026-12-15，2027-01-15 不行")
    void dateOutOfRange() throws Exception {
        postJson(body("\"0912345678\"", "\"2027-01-15\"", "\"18:30\"", "4"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields", aMapWithSize(1)))
                .andExpect(jsonPath("$.fields.reserveDate").value("只能預約今天起 30 天內的日期"));
    }

    @Test
    @DisplayName("AC-10 時段 10:15（API）")
    void invalidTime() throws Exception {
        postJson(body("\"0912345678\"", "\"2026-12-20\"", "\"10:15\"", "4"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields", aMapWithSize(1)))
                .andExpect(jsonPath("$.fields.reserveTime").value("請選擇營業時段"));
    }

    @Test
    @DisplayName("§7 空的請求：每一個必填欄都列出來，各一個訊息")
    void emptyRequestListsAllRequiredFields() throws Exception {
        postJson("{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("資料格式不正確"))
                .andExpect(jsonPath("$.fields", aMapWithSize(5)))
                .andExpect(jsonPath("$.fields.name").value("請輸入姓名（1～20 字）"))
                .andExpect(jsonPath("$.fields.phone").value("手機格式不正確"))
                .andExpect(jsonPath("$.fields.reserveDate").value("只能預約今天起 30 天內的日期"))
                .andExpect(jsonPath("$.fields.reserveTime").value("請選擇營業時段"))
                .andExpect(jsonPath("$.fields.people").value("一次最多預約 8 位"));
    }
}
