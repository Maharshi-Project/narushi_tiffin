package com.narushi.menu;

/**
 * Whether a menu takes orders right now (BUSINESS_RULES §1): {@code OPEN} before the deadline, {@code LATE} between
 * deadline and closing time when late orders are enabled, otherwise {@code CLOSED}.
 */
public enum OrderingState {
    OPEN,
    LATE,
    CLOSED
}
