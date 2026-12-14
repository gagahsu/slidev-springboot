package com.example.cafe.config;

import java.time.Clock;
import java.time.ZoneId;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 「今天」指台灣時間（Asia/Taipei）的日期（spec §7）。
 * 程式一律用 {@code LocalDate.now(clock)}；測試時換成 {@code Clock.fixed}（plan §3）。
 */
@Configuration
public class TimeConfig {

    public static final ZoneId TAIPEI = ZoneId.of("Asia/Taipei");

    @Bean
    public Clock clock() {
        return Clock.system(TAIPEI);
    }
}
