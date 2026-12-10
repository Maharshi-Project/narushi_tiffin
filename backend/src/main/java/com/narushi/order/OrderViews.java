package com.narushi.order;

import com.narushi.catalogue.ItemKind;
import com.narushi.customer.CustomerService.AddressSnapshot;
import com.narushi.customer.CustomerService.Contact;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Response shapes of the order endpoints. */
final class OrderViews {

    private OrderViews() {}

    record PairView(UUID dishId, UUID baseId, String dishName, String baseName, Integer baseSetSize) {}

    record TiffinView(
            UUID id,
            TiffinSize size,
            int quantity,
            BigDecimal standardPrice,
            BigDecimal unitPrice,
            String priceNote,
            BigDecimal lineTotal,
            List<PairView> pairs) {}

    record ExtraView(UUID menuItemId, String name, BigDecimal unitPrice, int quantity, BigDecimal lineTotal) {}

    /** A proposed edit with names resolved from the menu, for showing it. */
    record ProposedTiffin(TiffinSize size, int quantity, List<PairView> pairs) {}

    record ProposedExtra(UUID menuItemId, String name, int quantity) {}

    record ProposedView(UUID addressId, String note, List<ProposedTiffin> tiffins, List<ProposedExtra> extras) {}

    record ChangeRequestView(
            UUID id,
            ChangeRequestKind kind,
            ChangeRequestStatus status,
            ProposedView proposed,
            Instant requestedAt,
            Instant decidedAt,
            String note) {}

    /**
     * An order as its customer sees it. {@code canEdit}, {@code canCancel} and {@code canRequestChange} say which
     * actions the rules allow right now (BUSINESS_RULES §7); the server checks again when they are used.
     */
    record OrderView(
            UUID id,
            String orderNumber,
            LocalDate menuDate,
            OrderStatus status,
            Instant placedAt,
            Instant confirmedAt,
            Instant deliveredAt,
            UUID billId,
            Instant deadlineAt,
            Instant closingAt,
            UUID addressId,
            AddressSnapshot address,
            String deliveryAreaName,
            BigDecimal locationCharge,
            BigDecimal total,
            String note,
            List<TiffinView> tiffins,
            List<ExtraView> extras,
            String rejectionReason,
            String cancelReason,
            boolean canEdit,
            boolean canCancel,
            boolean canRequestChange,
            ChangeRequestView changeRequest) {}

    record HistoryView(String oldStatus, String newStatus, String note, Instant at) {}

    record AdminOrderView(OrderView order, Contact customer, List<HistoryView> history) {}

    record AdminChangeRequestView(ChangeRequestView request, AdminOrderView order) {}

    // --- Kitchen (BUSINESS_RULES §9) -------------------------------------------------------------------------------

    record DishCount(UUID menuItemId, String name, int pairs) {}

    /** {@code kind} is BREAD or RICE; {@code pieces} = pairs × set size, for countable breads such as roti. */
    record BaseCount(UUID menuItemId, ItemKind kind, String name, int pairs, Integer pieces) {}

    record ExtraCount(UUID menuItemId, String name, int quantity) {}

    record KitchenSummary(
            int orders,
            int tiffins,
            int half,
            int full,
            BigDecimal value,
            List<DishCount> dishes,
            List<BaseCount> bases,
            List<ExtraCount> extras) {}

    record ConfirmAllPreview(List<UUID> orderIds, KitchenSummary summary) {}

    record ConfirmAllResult(int confirmed) {}

    record DeliverResult(int delivered) {}

    record CancelResult(int cancelled) {}
}
