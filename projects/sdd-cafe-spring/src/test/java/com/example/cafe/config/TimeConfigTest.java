package com.example.cafe.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.ZoneId;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class TimeConfigTest {

    @Test
    @DisplayName("§7 「今天」以台灣時間（Asia/Taipei）計算")
    void clockUsesTaipeiZone() {
        assertThat(new TimeConfig().clock().getZone()).isEqualTo(ZoneId.of("Asia/Taipei"));
    }
}
