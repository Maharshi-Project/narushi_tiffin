package com.narushi.order;

import java.util.Set;

/** BUSINESS_RULES §7. Every order needs admin confirmation (ADR 0007). */
public enum OrderStatus {
    PLACED,
    LATE_PLACED,
    CONFIRMED,
    DELIVERED,
    REJECTED,
    CANCELLED,
    EXPIRED;

    /** Statuses that hold their share of the menu's limits (BUSINESS_RULES §8). */
    public static final Set<OrderStatus> HOLDING = Set.of(PLACED, CONFIRMED, DELIVERED);

    /** Waiting for the admin. */
    public static final Set<OrderStatus> UNCONFIRMED = Set.of(PLACED, LATE_PLACED);

    /** What the kitchen cooks (BUSINESS_RULES §9). */
    public static final Set<OrderStatus> KITCHEN = Set.of(CONFIRMED, DELIVERED);

    public boolean unconfirmed() {
        return UNCONFIRMED.contains(this);
    }
}
