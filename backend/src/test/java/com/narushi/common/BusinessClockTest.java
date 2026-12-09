package com.narushi.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;

class BusinessClockTest {

    private static final AppProperties PROPERTIES =
            new AppProperties(ZoneId.of("Asia/Kolkata"), new AppProperties.Cors(List.of()));

    @Test
    void reportsTheBusinessDateInKolkataNotUtc() {
        // 2026-12-09 20:00 UTC is already 2026-12-10 01:30 in Asia/Kolkata
        Clock utc = Clock.fixed(Instant.parse("2026-12-09T20:00:00Z"), ZoneOffset.UTC);

        BusinessClock clock = new BusinessClock(utc, PROPERTIES);

        assertThat(clock.today()).isEqualTo(LocalDate.of(2026, 12, 10));
        assertThat(clock.now().getHour()).isEqualTo(1);
        assertThat(clock.now().getMinute()).isEqualTo(30);
    }
}
