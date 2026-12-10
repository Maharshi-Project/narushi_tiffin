package com.narushi.menu;

import com.narushi.catalogue.ItemKind;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Response shapes of the menu endpoints. */
final class MenuViews {

    private MenuViews() {}

    // --- Admin ---------------------------------------------------------------------------------------------------

    record MenuSummary(
            LocalDate date,
            MenuStatus status,
            int itemCount,
            String deadlineTime,
            String closingTime,
            OrderingState orderingState) {}

    record AdminMenuItemView(
            UUID id,
            UUID catalogueItemId,
            ItemKind kind,
            String name,
            String description,
            Integer setSize,
            BigDecimal price,
            boolean catalogueActive,
            Integer itemLimit,
            boolean available,
            boolean inUse,
            int held) {}

    /** {@code editable} is false once the menu date has passed. */
    record AdminMenuView(
            LocalDate date,
            MenuStatus status,
            String deadlineTime,
            String closingTime,
            Instant deadlineAt,
            Instant closingAt,
            boolean lateOrdersEnabled,
            Integer tiffinLimit,
            int heldTiffins,
            Instant publishedAt,
            OrderingState orderingState,
            boolean editable,
            List<AdminMenuItemView> items) {}

    // --- Public (ARCHITECTURE §9: published data only; no limits, counts or location charges) ---------------------

    record PublicMenuSummary(LocalDate date, OrderingState orderingState, boolean soldOut) {}

    record StandardPrices(BigDecimal half, BigDecimal full) {}

    record PublicDish(UUID id, ItemKind kind, String name, String description, boolean soldOut) {}

    /** A bread (may have a set size) or a rice. */
    record PublicBase(UUID id, ItemKind kind, String name, String description, Integer setSize, boolean soldOut) {}

    record PublicExtra(UUID id, String name, String description, BigDecimal price, boolean soldOut) {}

    record PublicMenuView(
            LocalDate date,
            Instant deadlineAt,
            Instant closingAt,
            boolean lateOrdersEnabled,
            OrderingState orderingState,
            StandardPrices standardPrices,
            String confirmedByText,
            boolean soldOut,
            List<PublicDish> dishes,
            List<PublicBase> bases,
            List<PublicExtra> extras) {}
}
