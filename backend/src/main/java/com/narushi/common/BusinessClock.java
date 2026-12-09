package com.narushi.common;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.springframework.stereotype.Component;

/**
 * The server's authoritative notion of "now" in the business timezone (Asia/Kolkata). Business rules must use this
 * rather than the client clock or the JVM default zone.
 */
@Component
public class BusinessClock {

    private final Clock clock;
    private final ZoneId zone;

    public BusinessClock(Clock clock, AppProperties properties) {
        this.clock = clock;
        this.zone = properties.businessTimezone();
    }

    public ZonedDateTime now() {
        return ZonedDateTime.now(clock).withZoneSameInstant(zone);
    }

    public LocalDate today() {
        return now().toLocalDate();
    }

    public ZoneId zone() {
        return zone;
    }
}
