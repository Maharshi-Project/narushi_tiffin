package com.narushi.menu;

import com.narushi.catalogue.ItemKind;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;

/** A menu as the order module sees it: times, limits and items with their catalogue details. */
public record OrderableMenu(
        UUID id,
        LocalDate date,
        MenuStatus status,
        Instant deadlineAt,
        Instant closingAt,
        boolean lateOrdersEnabled,
        Integer tiffinLimit,
        Map<UUID, Item> items) {

    public record Item(
            UUID id,
            ItemKind kind,
            String name,
            Integer setSize,
            BigDecimal price,
            boolean available,
            Integer itemLimit) {}

    public OrderingState orderingState(Instant now) {
        return OrderingState.at(now, deadlineAt, closingAt, lateOrdersEnabled);
    }

    public boolean published() {
        return status == MenuStatus.PUBLISHED;
    }
}
