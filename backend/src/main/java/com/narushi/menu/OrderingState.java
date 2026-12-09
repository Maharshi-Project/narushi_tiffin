package com.narushi.menu;

import java.time.Instant;

/**
 * Whether a menu takes orders right now (BUSINESS_RULES §1): {@code OPEN} before the deadline, {@code LATE} between
 * deadline and closing time when late orders are enabled, otherwise {@code CLOSED}.
 */
public enum OrderingState {
    OPEN,
    LATE,
    CLOSED;

    public static OrderingState at(Instant now, Instant deadline, Instant closing, boolean lateOrdersEnabled) {
        if (!now.isBefore(closing)) {
            return CLOSED;
        }
        if (now.isBefore(deadline)) {
            return OPEN;
        }
        return lateOrdersEnabled ? LATE : CLOSED;
    }
}
