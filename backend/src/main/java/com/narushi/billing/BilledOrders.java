package com.narushi.billing;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * What billing needs to know about orders, implemented by the order module so billing does not depend on it (the
 * order module calls billing when orders are delivered or cancelled).
 */
public interface BilledOrders {

    /** One order on a bill. {@code status} is DELIVERED, or CANCELLED when it was cancelled after finalising. */
    record BilledOrder(
            UUID orderId,
            String orderNumber,
            LocalDate menuDate,
            String status,
            int half,
            int full,
            int extras,
            BigDecimal total) {}

    /** Σ order totals per bill. Bills without orders are absent. */
    Map<UUID, BigDecimal> totals(Collection<UUID> billIds);

    List<BilledOrder> ordersOn(UUID billId);

    long countOn(UUID billId);

    /**
     * Orders per customer with menu dates in {@code [from, to]} that may still be delivered: CONFIRMED ones, and
     * unconfirmed ones whose day has not ended. A bill cannot be finalised while any remain.
     */
    Map<UUID, Long> waiting(Collection<UUID> customerIds, LocalDate from, LocalDate to, LocalDate today);
}
