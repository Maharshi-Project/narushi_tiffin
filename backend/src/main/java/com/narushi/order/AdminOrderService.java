package com.narushi.order;

import com.narushi.billing.BillingService;
import com.narushi.billing.BillingService.CancelOutcome;
import com.narushi.catalogue.ItemKind;
import com.narushi.common.ApiException;
import com.narushi.common.BusinessClock;
import com.narushi.common.Texts;
import com.narushi.customer.CustomerService;
import com.narushi.customer.CustomerService.Contact;
import com.narushi.menu.MenuService;
import com.narushi.menu.OrderableMenu;
import com.narushi.notification.NotificationService;
import com.narushi.notification.NotificationType;
import com.narushi.order.OrderRequests.PriceChange;
import com.narushi.order.OrderViews.AdminChangeRequestView;
import com.narushi.order.OrderViews.AdminOrderView;
import com.narushi.order.OrderViews.BaseCount;
import com.narushi.order.OrderViews.ConfirmAllPreview;
import com.narushi.order.OrderViews.DishCount;
import com.narushi.order.OrderViews.ExtraCount;
import com.narushi.order.OrderViews.HistoryView;
import com.narushi.order.OrderViews.KitchenSummary;
import com.narushi.order.OrderViews.OrderView;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The admin's order work (BUSINESS_RULES §7, §9, ADR 0007): confirm, reject, change requests, kitchen summary. */
@Service
public class AdminOrderService {

    private final OrderRepository orders;
    private final ChangeRequestRepository changeRequests;
    private final StatusHistoryRepository history;
    private final MenuService menus;
    private final CustomerService customers;
    private final OrderPricer pricer;
    private final OrderCapacity capacity;
    private final OrderViewMapper views;
    private final OrderSweeper sweeper;
    private final NotificationService notifications;
    private final BillingService billing;
    private final BusinessClock clock;

    AdminOrderService(
            OrderRepository orders,
            ChangeRequestRepository changeRequests,
            StatusHistoryRepository history,
            MenuService menus,
            CustomerService customers,
            OrderPricer pricer,
            OrderCapacity capacity,
            OrderViewMapper views,
            OrderSweeper sweeper,
            NotificationService notifications,
            BillingService billing,
            BusinessClock clock) {
        this.orders = orders;
        this.changeRequests = changeRequests;
        this.history = history;
        this.menus = menus;
        this.customers = customers;
        this.pricer = pricer;
        this.capacity = capacity;
        this.views = views;
        this.sweeper = sweeper;
        this.notifications = notifications;
        this.billing = billing;
        this.clock = clock;
    }

    // --- Reading -------------------------------------------------------------------------------------------------

    /** Orders of one menu, optionally by status, pincode or a menu item they contain. */
    @Transactional(readOnly = true)
    List<AdminOrderView> list(LocalDate date, Collection<OrderStatus> statuses, String pincode, UUID menuItemId) {
        sweeper.sweepIfDue();
        OrderableMenu menu = menu(date);
        Set<OrderStatus> wanted =
                statuses == null || statuses.isEmpty() ? Set.of(OrderStatus.values()) : Set.copyOf(statuses);
        List<CustomerOrder> found = orders.findByMenuIdAndStatusInOrderByPlacedAtAsc(menu.id(), wanted).stream()
                .filter(o -> pincode == null
                        || pincode.isBlank()
                        || o.getDeliveryPincode().equals(pincode.strip()))
                .filter(o -> menuItemId == null || uses(o, menuItemId))
                .toList();
        return adminViews(found, false);
    }

    @Transactional(readOnly = true)
    AdminOrderView get(UUID orderId) {
        sweeper.sweepIfDue();
        return adminViews(List.of(order(orderId)), true).getFirst();
    }

    // --- Confirming and rejecting ----------------------------------------------------------------------------------

    /**
     * Confirms one order, optionally at a different price per tiffin line (extras keep their price). A LATE_PLACED
     * order holds nothing yet, so it is checked against the limits under the menu lock first.
     */
    @Transactional
    AdminOrderView confirm(UUID orderId, UUID adminId, List<PriceChange> prices) {
        sweeper.sweep();
        CustomerOrder order = order(orderId);
        requireUnconfirmed(order);
        OrderableMenu menu = menus.lockForOrdering(order.getMenuId());
        if (order.getStatus() == OrderStatus.LATE_PLACED) {
            capacity.check(menu, Demand.of(order), order.getId());
        }
        List<String> changes = new ArrayList<>();
        for (PriceChange change : prices == null ? List.<PriceChange>of() : prices) {
            OrderTiffin tiffin = order.getTiffins().stream()
                    .filter(t -> t.getId().equals(change.tiffinId()))
                    .findFirst()
                    .orElseThrow(() -> ApiException.invalidField("prices", "That tiffin is not on this order"));
            if (tiffin.getUnitPrice().compareTo(change.unitPrice()) != 0) {
                changes.add("%s ×%d: %s → %s%s"
                        .formatted(
                                tiffin.getSize() == TiffinSize.HALF ? "Half" : "Full",
                                tiffin.getQuantity(),
                                Texts.money(tiffin.getUnitPrice()),
                                Texts.money(change.unitPrice()),
                                change.note() == null || change.note().isBlank()
                                        ? ""
                                        : " (" + change.note().strip() + ")"));
                tiffin.changePrice(change.unitPrice(), change.note());
            }
        }
        order.recalculateTotal();
        confirm(order, menu, adminId, changes.isEmpty() ? null : "Price changed: " + String.join("; ", changes));
        return adminViews(List.of(order), true).getFirst();
    }

    /** What "Confirm all" would confirm: every PLACED order of the menu, with kitchen counts for the popup. */
    @Transactional(readOnly = true)
    ConfirmAllPreview confirmAllPreview(LocalDate date) {
        sweeper.sweepIfDue();
        OrderableMenu menu = menu(date);
        List<CustomerOrder> placed =
                orders.findByMenuIdAndStatusInOrderByPlacedAtAsc(menu.id(), Set.of(OrderStatus.PLACED));
        return new ConfirmAllPreview(placed.stream().map(CustomerOrder::getId).toList(), summarise(placed, menu));
    }

    /**
     * Confirms the orders shown in the popup at their current prices: only those still PLACED on this menu, so an order
     * placed or cancelled after the popup opened is left alone. LATE_PLACED orders are confirmed one by one.
     */
    @Transactional
    int confirmAll(LocalDate date, UUID adminId, List<UUID> orderIds) {
        sweeper.sweep();
        OrderableMenu menu = menu(date);
        int confirmed = 0;
        for (CustomerOrder order : orders.findAllById(orderIds)) {
            if (order.getMenuId().equals(menu.id()) && order.getStatus() == OrderStatus.PLACED) {
                confirm(order, menu, adminId, "Confirmed with Confirm all");
                confirmed++;
            }
        }
        return confirmed;
    }

    @Transactional
    AdminOrderView reject(UUID orderId, UUID adminId, String reason) {
        sweeper.sweep();
        CustomerOrder order = order(orderId);
        requireUnconfirmed(order);
        OrderableMenu menu = menus.orderableById(order.getMenuId());
        Instant now = now();
        OrderStatus from = order.getStatus();
        order.reject(adminId, reason, now);
        history.save(new OrderStatusHistory(
                order.getId(), from, OrderStatus.REJECTED, adminId, order.getRejectionReason(), now));
        notifications.notify(
                order.getCustomerId(),
                NotificationType.ORDER_REJECTED,
                "Order " + order.getOrderNumber() + " not accepted",
                "Sorry, we could not accept your order for " + Texts.day(menu.date()) + "."
                        + (order.getRejectionReason() == null ? "" : " Reason: " + order.getRejectionReason()),
                link(order));
        return adminViews(List.of(order), true).getFirst();
    }

    private void confirm(CustomerOrder order, OrderableMenu menu, UUID adminId, String note) {
        Instant now = now();
        OrderStatus from = order.getStatus();
        order.confirm(adminId, now);
        history.save(new OrderStatusHistory(order.getId(), from, OrderStatus.CONFIRMED, adminId, note, now));
        notifications.notify(
                order.getCustomerId(),
                NotificationType.ORDER_CONFIRMED,
                "Order " + order.getOrderNumber() + " confirmed",
                "Your order for " + Texts.day(menu.date()) + " is confirmed. Total "
                        + Texts.money(order.getTotalAmount()) + ".",
                link(order));
    }

    // --- Delivery and admin cancellation (BUSINESS_RULES §7, §10) ------------------------------------------------

    /** Marks one confirmed order delivered; it joins the customer's open bill for its week. */
    @Transactional
    AdminOrderView deliver(UUID orderId, UUID adminId) {
        sweeper.sweep();
        CustomerOrder order = order(orderId);
        if (order.getStatus() != OrderStatus.CONFIRMED) {
            throw ApiException.conflict(
                    "ORDER_NOT_CONFIRMED",
                    order.getStatus() == OrderStatus.DELIVERED
                            ? "This order is already marked delivered."
                            : "Only confirmed orders can be marked delivered.");
        }
        OrderableMenu menu = menus.orderableById(order.getMenuId());
        if (menu.date().isAfter(clock.today())) {
            throw ApiException.conflict(
                    "DELIVERY_TOO_EARLY", "Orders can be marked delivered from " + Texts.day(menu.date()) + ".");
        }
        deliver(order, menu, adminId, null);
        return adminViews(List.of(order), true).getFirst();
    }

    /**
     * Marks the listed orders delivered: the admin's current view of one menu, perhaps filtered to a pincode. Only
     * those still CONFIRMED on this menu are changed, so an order cancelled meanwhile is left alone.
     */
    @Transactional
    int deliverMany(LocalDate date, UUID adminId, List<UUID> orderIds) {
        sweeper.sweep();
        OrderableMenu menu = menu(date);
        if (menu.date().isAfter(clock.today())) {
            throw ApiException.conflict(
                    "DELIVERY_TOO_EARLY", "Orders can be marked delivered from " + Texts.day(menu.date()) + ".");
        }
        List<CustomerOrder> due = orders.findAllById(orderIds).stream()
                .filter(o -> o.getMenuId().equals(menu.id()) && o.getStatus() == OrderStatus.CONFIRMED)
                // One billing lock per customer, always taken in the same order.
                .sorted(Comparator.comparing(CustomerOrder::getCustomerId).thenComparing(CustomerOrder::getOrderNumber))
                .toList();
        for (CustomerOrder order : due) {
            deliver(order, menu, adminId, "Marked delivered with others");
        }
        return due.size();
    }

    private void deliver(CustomerOrder order, OrderableMenu menu, UUID adminId, String note) {
        Instant now = now();
        UUID billId = billing.billForDelivery(order.getCustomerId(), menu.date());
        order.deliver(adminId, billId, now);
        closePendingRequest(order, adminId, "The order was delivered", now);
        history.save(new OrderStatusHistory(
                order.getId(), OrderStatus.CONFIRMED, OrderStatus.DELIVERED, adminId, note, now));
    }

    /**
     * The admin cancels any order that is not already final, with a reason (BUSINESS_RULES §7). A delivered order
     * leaves its open bill, or stays on its finalised bill with a credit for its amount (§10).
     */
    @Transactional
    AdminOrderView cancel(UUID orderId, UUID adminId, String reason) {
        sweeper.sweep();
        CustomerOrder order = order(orderId);
        OrderStatus from = order.getStatus();
        if (!(from.unconfirmed() || from == OrderStatus.CONFIRMED || from == OrderStatus.DELIVERED)) {
            throw ApiException.conflict(
                    "ORDER_NOT_CANCELLABLE",
                    "This order is " + from.name().toLowerCase().replace('_', ' ') + " already.");
        }
        cancel(order, menus.orderableById(order.getMenuId()), adminId, reason);
        return adminViews(List.of(order), true).getFirst();
    }

    /**
     * Cancels the listed orders of one menu with the same reason, each exactly as a single admin cancellation. Only
     * those still CONFIRMED on this menu are changed; the rest are ignored.
     */
    @Transactional
    int cancelMany(LocalDate date, UUID adminId, List<UUID> orderIds, String reason) {
        sweeper.sweep();
        OrderableMenu menu = menu(date);
        List<CustomerOrder> due = orders.findAllById(orderIds).stream()
                .filter(o -> o.getMenuId().equals(menu.id()) && o.getStatus() == OrderStatus.CONFIRMED)
                // Same lock order as deliverMany: one billing lock per customer, always taken in the same order.
                .sorted(Comparator.comparing(CustomerOrder::getCustomerId).thenComparing(CustomerOrder::getOrderNumber))
                .toList();
        for (CustomerOrder order : due) {
            cancel(order, menu, adminId, reason);
        }
        return due.size();
    }

    private void cancel(CustomerOrder order, OrderableMenu menu, UUID adminId, String reason) {
        OrderStatus from = order.getStatus();
        Instant now = now();
        order.cancel(adminId, reason, now);
        closePendingRequest(order, adminId, "The order was cancelled", now);
        String billNote = "";
        if (order.getBillId() != null) {
            UUID billId = order.getBillId();
            CancelOutcome outcome = billing.orderCancelled(
                    order.getCustomerId(),
                    billId,
                    order.getId(),
                    order.getOrderNumber(),
                    order.getTotalAmount(),
                    adminId);
            if (outcome.staysOnBill()) {
                billNote = outcome.credited().signum() > 0
                        ? " " + Texts.money(outcome.credited()) + " is credited to bill " + outcome.billNumber() + "."
                        : "";
            } else {
                order.detachFromBill();
                orders.flush();
                billing.dropIfEmpty(billId);
            }
        }
        history.save(new OrderStatusHistory(
                order.getId(), from, OrderStatus.CANCELLED, adminId, order.getCancelReason() + billNote, now));
        notifications.notify(
                order.getCustomerId(),
                NotificationType.ORDER_CANCELLED,
                "Order " + order.getOrderNumber() + " cancelled",
                "Your order for " + Texts.day(menu.date()) + " was cancelled. Reason: " + order.getCancelReason()
                        + billNote,
                link(order));
    }

    /** A pending change request is moot once the order is delivered or cancelled. */
    private void closePendingRequest(CustomerOrder order, UUID adminId, String why, Instant now) {
        changeRequests
                .findByOrderIdAndStatus(order.getId(), ChangeRequestStatus.PENDING)
                .ifPresent(r -> r.decide(ChangeRequestStatus.LAPSED, adminId, why, now));
    }

    /** One day with confirmed orders nobody marked delivered. */
    public record UndeliveredDay(LocalDate date, long orders) {}

    /** Days before today with confirmed orders nobody marked delivered (dashboard warning). */
    @Transactional(readOnly = true)
    public List<UndeliveredDay> undeliveredDays() {
        return orders.undeliveredDaysBefore(clock.today()).stream()
                .map(r -> new UndeliveredDay(
                        r[0] instanceof LocalDate d ? d : ((java.sql.Date) r[0]).toLocalDate(),
                        ((Number) r[1]).longValue()))
                .toList();
    }

    // --- Change requests -------------------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    List<AdminChangeRequestView> pendingChangeRequests() {
        sweeper.sweepIfDue();
        List<OrderChangeRequest> pending =
                changeRequests.findByStatusOrderByRequestedAtAsc(ChangeRequestStatus.PENDING);
        Map<UUID, CustomerOrder> byId =
                orders
                        .findAllById(pending.stream()
                                .map(OrderChangeRequest::getOrderId)
                                .toList())
                        .stream()
                        .collect(Collectors.toMap(CustomerOrder::getId, o -> o));
        Map<UUID, AdminOrderView> orderViews = adminViews(List.copyOf(byId.values()), false).stream()
                .collect(Collectors.toMap(v -> v.order().id(), v -> v));
        Map<UUID, OrderableMenu> menuCache = new HashMap<>();
        return pending.stream()
                .map(r -> {
                    CustomerOrder o = byId.get(r.getOrderId());
                    OrderableMenu menu = menuCache.computeIfAbsent(o.getMenuId(), menus::orderableById);
                    return new AdminChangeRequestView(views.changeRequestView(r, menu), orderViews.get(o.getId()));
                })
                .toList();
    }

    /**
     * Approves or rejects a pending request. An approved cancellation cancels the order; an approved edit replaces its
     * lines at current prices after checking the limits again under the menu lock. Requests lapse at closing time.
     */
    @Transactional
    AdminOrderView decideChange(UUID requestId, boolean approve, UUID adminId, String note) {
        sweeper.sweep();
        OrderChangeRequest request =
                changeRequests.findById(requestId).orElseThrow(() -> ApiException.notFound("Change request"));
        if (request.getStatus() != ChangeRequestStatus.PENDING) {
            throw ApiException.conflict(
                    "CHANGE_NOT_PENDING",
                    request.getStatus() == ChangeRequestStatus.LAPSED
                            ? "This request lapsed at closing time."
                            : "This request has already been decided.");
        }
        CustomerOrder order = order(request.getOrderId());
        OrderableMenu menu = menus.lockForOrdering(order.getMenuId());
        // Decisions on one order queue on its menu lock: another admin may have decided this request meanwhile.
        if (changeRequests.currentStatus(requestId) != ChangeRequestStatus.PENDING) {
            throw ApiException.conflict("CHANGE_NOT_PENDING", "This request has already been decided.");
        }
        Instant now = now();
        if (!now.isBefore(menu.closingAt())) {
            throw ApiException.conflict("CHANGE_NOT_PENDING", "This request lapsed at closing time.");
        }
        String what = request.getKind() == ChangeRequestKind.CANCEL ? "cancellation" : "change";

        if (!approve) {
            request.decide(ChangeRequestStatus.REJECTED, adminId, note, now);
            history.save(new OrderStatusHistory(
                    order.getId(),
                    order.getStatus(),
                    order.getStatus(),
                    adminId,
                    "Requested " + what + " not approved" + (request.getNote() == null ? "" : ": " + request.getNote()),
                    now));
            notifications.notify(
                    order.getCustomerId(),
                    NotificationType.CHANGE_REJECTED,
                    "Requested " + what + " not approved",
                    "Order " + order.getOrderNumber() + " for " + Texts.day(menu.date()) + " stays as it was."
                            + (request.getNote() == null ? "" : " " + request.getNote()),
                    link(order));
            return adminViews(List.of(order), true).getFirst();
        }

        if (order.getStatus() != OrderStatus.CONFIRMED) {
            throw ApiException.conflict("ORDER_NOT_CONFIRMED", "This order is no longer confirmed.");
        }
        if (request.getKind() == ChangeRequestKind.CANCEL) {
            order.cancel(order.getCustomerId(), "Cancelled at the customer's request", now);
            history.save(new OrderStatusHistory(
                    order.getId(),
                    OrderStatus.CONFIRMED,
                    OrderStatus.CANCELLED,
                    adminId,
                    "Cancellation request approved",
                    now));
        } else {
            OrderDraft draft = views.draft(request);
            PricedOrder priced = pricer.price(order.getCustomerId(), menu, draft);
            capacity.check(menu, priced.demand(), order.getId());
            order.apply(priced, draft.note());
            history.save(new OrderStatusHistory(
                    order.getId(),
                    OrderStatus.CONFIRMED,
                    OrderStatus.CONFIRMED,
                    adminId,
                    "Change request approved. New total " + Texts.money(order.getTotalAmount()),
                    now));
        }
        request.decide(ChangeRequestStatus.APPROVED, adminId, note, now);
        notifications.notify(
                order.getCustomerId(),
                NotificationType.CHANGE_APPROVED,
                "Requested " + what + " approved",
                request.getKind() == ChangeRequestKind.CANCEL
                        ? "Order " + order.getOrderNumber() + " for " + Texts.day(menu.date()) + " is cancelled."
                        : "Order " + order.getOrderNumber() + " for " + Texts.day(menu.date()) + " is updated. Total "
                                + Texts.money(order.getTotalAmount()) + ".",
                link(order));
        return adminViews(List.of(order), true).getFirst();
    }

    // --- Kitchen and dashboard -------------------------------------------------------------------------------------

    /** What to cook for a menu: confirmed and delivered orders (BUSINESS_RULES §9). */
    @Transactional(readOnly = true)
    KitchenSummary kitchenSummary(LocalDate date) {
        sweeper.sweepIfDue();
        OrderableMenu menu = menu(date);
        return summarise(orders.findByMenuIdAndStatusInOrderByPlacedAtAsc(menu.id(), OrderStatus.KITCHEN), menu);
    }

    /** Today's orders for the admin dashboard. */
    public record OrdersToday(
            int unconfirmed, int confirmed, int tiffins, BigDecimal value, boolean pastDeadline, long pendingChanges) {}

    @Transactional(readOnly = true)
    public OrdersToday today() {
        sweeper.sweepIfDue();
        long pendingChanges = changeRequests.countByStatus(ChangeRequestStatus.PENDING);
        return menus.orderable(clock.today())
                .map(menu -> {
                    List<CustomerOrder> list = orders.findByMenuIdAndStatusInOrderByPlacedAtAsc(
                            menu.id(),
                            Set.of(
                                    OrderStatus.PLACED,
                                    OrderStatus.LATE_PLACED,
                                    OrderStatus.CONFIRMED,
                                    OrderStatus.DELIVERED));
                    int unconfirmed = (int) list.stream()
                            .filter(o -> o.getStatus().unconfirmed())
                            .count();
                    List<CustomerOrder> kitchen = list.stream()
                            .filter(o -> OrderStatus.KITCHEN.contains(o.getStatus()))
                            .toList();
                    return new OrdersToday(
                            unconfirmed,
                            kitchen.size(),
                            kitchen.stream()
                                    .mapToInt(CustomerOrder::tiffinCount)
                                    .sum(),
                            kitchen.stream()
                                    .map(CustomerOrder::getTotalAmount)
                                    .reduce(BigDecimal.ZERO, BigDecimal::add),
                            !now().isBefore(menu.deadlineAt()),
                            pendingChanges);
                })
                .orElse(new OrdersToday(0, 0, 0, BigDecimal.ZERO, false, pendingChanges));
    }

    /** Counts per item; a base's kind (bread or rice) comes from the menu, since catalogue kinds never change. */
    static KitchenSummary summarise(List<CustomerOrder> list, OrderableMenu menu) {
        int half = 0;
        int full = 0;
        BigDecimal value = BigDecimal.ZERO;
        Map<UUID, DishCount> dishes = new LinkedHashMap<>();
        Map<UUID, BaseCount> bases = new LinkedHashMap<>();
        Map<UUID, ExtraCount> extras = new LinkedHashMap<>();
        for (CustomerOrder o : list) {
            value = value.add(o.getTotalAmount());
            for (OrderTiffin t : o.getTiffins()) {
                int q = t.getQuantity();
                if (t.getSize() == TiffinSize.HALF) {
                    half += q;
                } else {
                    full += q;
                }
                for (OrderTiffinPair p : t.getPairs()) {
                    dishes.merge(
                            p.getDishMenuItemId(),
                            new DishCount(p.getDishMenuItemId(), p.getDishName(), q),
                            (a, b) -> new DishCount(a.menuItemId(), a.name(), a.pairs() + b.pairs()));
                    Integer pieces = p.getBaseSetSize() == null ? null : p.getBaseSetSize() * q;
                    bases.merge(
                            p.getBaseMenuItemId(),
                            new BaseCount(p.getBaseMenuItemId(), baseKind(menu, p), p.getBaseName(), q, pieces),
                            (a, b) -> new BaseCount(
                                    a.menuItemId(),
                                    a.kind(),
                                    a.name(),
                                    a.pairs() + b.pairs(),
                                    a.pieces() == null && b.pieces() == null
                                            ? null
                                            : (a.pieces() == null ? 0 : a.pieces())
                                                    + (b.pieces() == null ? 0 : b.pieces())));
                }
            }
            for (OrderExtra e : o.getExtras()) {
                extras.merge(
                        e.getMenuItemId(),
                        new ExtraCount(e.getMenuItemId(), e.getName(), e.getQuantity()),
                        (a, b) -> new ExtraCount(a.menuItemId(), a.name(), a.quantity() + b.quantity()));
            }
        }
        return new KitchenSummary(
                list.size(),
                half + full,
                half,
                full,
                value,
                dishes.values().stream()
                        .sorted(Comparator.comparingInt(DishCount::pairs).reversed())
                        .toList(),
                bases.values().stream()
                        .sorted(Comparator.comparingInt(BaseCount::pairs).reversed())
                        .toList(),
                extras.values().stream()
                        .sorted(Comparator.comparingInt(ExtraCount::quantity).reversed())
                        .toList());
    }

    private static ItemKind baseKind(OrderableMenu menu, OrderTiffinPair pair) {
        OrderableMenu.Item item = menu.items().get(pair.getBaseMenuItemId());
        if (item != null) {
            return item.kind();
        }
        return pair.getBaseSetSize() == null ? ItemKind.RICE : ItemKind.BREAD;
    }

    // --- Helpers -------------------------------------------------------------------------------------------------

    private List<AdminOrderView> adminViews(List<CustomerOrder> list, boolean withHistory) {
        Instant now = now();
        List<OrderView> orderViews = views.views(list, now);
        Map<UUID, Contact> contacts = customers.contacts(
                list.stream().map(CustomerOrder::getCustomerId).collect(Collectors.toSet()));
        List<AdminOrderView> result = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) {
            CustomerOrder o = list.get(i);
            List<HistoryView> steps = withHistory
                    ? history.findByOrderIdOrderByCreatedAtAsc(o.getId()).stream()
                            .map(h ->
                                    new HistoryView(h.getOldStatus(), h.getNewStatus(), h.getNote(), h.getCreatedAt()))
                            .toList()
                    : List.of();
            result.add(new AdminOrderView(orderViews.get(i), contacts.get(o.getCustomerId()), steps));
        }
        return result;
    }

    private static boolean uses(CustomerOrder o, UUID menuItemId) {
        return o.getExtras().stream().anyMatch(e -> e.getMenuItemId().equals(menuItemId))
                || o.getTiffins().stream()
                        .flatMap(t -> t.getPairs().stream())
                        .anyMatch(p -> p.getDishMenuItemId().equals(menuItemId)
                                || p.getBaseMenuItemId().equals(menuItemId));
    }

    private void requireUnconfirmed(CustomerOrder order) {
        if (!order.getStatus().unconfirmed()) {
            throw ApiException.conflict(
                    "ORDER_NOT_UNCONFIRMED",
                    "This order is " + order.getStatus().name().toLowerCase().replace('_', ' ') + " already.");
        }
    }

    private OrderableMenu menu(LocalDate date) {
        return menus.orderable(date).orElseThrow(() -> ApiException.notFound("Menu"));
    }

    private CustomerOrder order(UUID orderId) {
        return orders.findById(orderId).orElseThrow(() -> ApiException.notFound("Order"));
    }

    private static String link(CustomerOrder order) {
        return "/orders/" + order.getId();
    }

    private Instant now() {
        return clock.now().toInstant();
    }
}
