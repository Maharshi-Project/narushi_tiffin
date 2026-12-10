package com.narushi.order;

import com.narushi.common.ApiException;
import com.narushi.common.BusinessClock;
import com.narushi.common.Texts;
import com.narushi.customer.CustomerService;
import com.narushi.menu.MenuService;
import com.narushi.menu.OrderableMenu;
import com.narushi.notification.NotificationService;
import com.narushi.notification.NotificationType;
import com.narushi.order.OrderRequests.ChangeRequestInput;
import com.narushi.order.OrderRequests.PlaceOrder;
import com.narushi.order.OrderViews.OrderView;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** What customers do with their own orders (BUSINESS_RULES §4, §7, §8, §14). */
@Service
class CustomerOrderService {

    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("h:mm a", Locale.ENGLISH);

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
    private final BusinessClock clock;

    CustomerOrderService(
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
        this.clock = clock;
    }

    /**
     * Checkout (ARCHITECTURE §8): approved customer, published menu, before closing time, served pincode, valid pairs,
     * server prices, limits for PLACED orders, order number, all under the menu lock. A repeated idempotency key
     * returns the order it already created.
     */
    @Transactional
    OrderView place(UUID customerId, PlaceOrder request) {
        customers.requireApproved(customerId);
        var existing = orders.findByCustomerIdAndIdempotencyKey(customerId, request.idempotencyKey());
        if (existing.isPresent()) {
            return views.view(existing.get(), now());
        }
        OrderableMenu found = menus.orderable(request.menuDate())
                .filter(OrderableMenu::published)
                .orElseThrow(() -> ApiException.notFound("Menu"));
        OrderableMenu menu = menus.lockForOrdering(found.id());
        // The same checkout sent twice at once: the copy that waited for the lock returns the order the first made.
        existing = orders.findByCustomerIdAndIdempotencyKey(customerId, request.idempotencyKey());
        if (existing.isPresent()) {
            return views.view(existing.get(), now());
        }
        Instant now = now();
        OrderStatus status = switch (menu.orderingState(now)) {
            case OPEN -> OrderStatus.PLACED;
            case LATE -> OrderStatus.LATE_PLACED;
            case CLOSED -> throw closed(menu, now);
        };
        PricedOrder priced = pricer.price(customerId, menu, request.order());
        if (status == OrderStatus.PLACED) {
            capacity.check(menu, priced.demand(), OrderCapacity.NONE);
        }
        CustomerOrder order = new CustomerOrder(
                menus.allocateOrderNumber(menu.id()), customerId, menu.id(), status, request.idempotencyKey(), now);
        order.apply(priced, request.order().note());
        orders.save(order);
        history.save(new OrderStatusHistory(order.getId(), null, status, customerId, null, now));
        notifyAdminsOfNewOrder(order, menu, priced.demand().tiffins());
        return views.view(order, menu, null, now);
    }

    @Transactional(readOnly = true)
    List<OrderView> list(UUID customerId) {
        sweeper.sweepIfDue();
        return views.views(orders.findByCustomerIdOrderByPlacedAtDesc(customerId, Limit.of(50)), now());
    }

    @Transactional(readOnly = true)
    OrderView get(UUID customerId, UUID orderId) {
        sweeper.sweepIfDue();
        return views.view(own(customerId, orderId), now());
    }

    /** A PLACED order may be edited before the deadline and stays PLACED; limits are checked again. */
    @Transactional
    OrderView edit(UUID customerId, UUID orderId, OrderDraft draft) {
        customers.requireApproved(customerId);
        CustomerOrder order = own(customerId, orderId);
        if (order.getStatus() != OrderStatus.PLACED) {
            throw ApiException.conflict(
                    "ORDER_NOT_EDITABLE",
                    order.getStatus() == OrderStatus.CONFIRMED
                            ? "This order is confirmed. Send a change request instead."
                            : "Only orders waiting for confirmation, placed before the deadline, can be changed.");
        }
        OrderableMenu menu = menus.lockForOrdering(order.getMenuId());
        Instant now = now();
        requireBeforeDeadline(menu, now, "EDIT_DEADLINE_PASSED", "Orders can be changed until ");
        PricedOrder priced = pricer.price(customerId, menu, draft);
        capacity.check(menu, priced.demand(), order.getId());
        order.apply(priced, draft.note());
        history.save(new OrderStatusHistory(
                order.getId(), order.getStatus(), order.getStatus(), customerId, "Changed by the customer", now));
        return views.view(order, menu, null, now);
    }

    /** A customer may cancel an unconfirmed order at any time before it is confirmed. */
    @Transactional
    OrderView cancel(UUID customerId, UUID orderId) {
        sweeper.sweep(); // an order whose menu day has ended is expired, not cancellable
        CustomerOrder order = own(customerId, orderId);
        if (!order.getStatus().unconfirmed()) {
            throw ApiException.conflict(
                    "ORDER_NOT_CANCELLABLE",
                    order.getStatus() == OrderStatus.CONFIRMED
                            ? "This order is confirmed. Send a cancel request instead."
                            : "This order can no longer be cancelled.");
        }
        Instant now = now();
        OrderStatus from = order.getStatus();
        order.cancel(customerId, null, now);
        history.save(new OrderStatusHistory(
                order.getId(), from, OrderStatus.CANCELLED, customerId, "Cancelled by the customer", now));
        LocalDate date = menus.orderableById(order.getMenuId()).date();
        notifications.notifyAdmins(
                NotificationType.ORDER_CANCELLED_BY_CUSTOMER,
                "Order " + order.getOrderNumber() + " cancelled",
                fullName(customerId) + " cancelled their order for " + Texts.day(date) + ".",
                ordersLink(date) + "&show=CLOSED");
        return views.view(order, now);
    }

    /**
     * Edits and cancellations of a confirmed order are requests the admin decides (BUSINESS_RULES §7): only before the
     * deadline, one pending at a time; the order stands unchanged meanwhile.
     */
    @Transactional
    OrderView requestChange(UUID customerId, UUID orderId, ChangeRequestInput input) {
        customers.requireApproved(customerId);
        CustomerOrder order = own(customerId, orderId);
        if (order.getStatus() != OrderStatus.CONFIRMED) {
            throw ApiException.conflict(
                    "ORDER_NOT_CONFIRMED",
                    "Change requests are for confirmed orders. Change or cancel this one directly.");
        }
        OrderableMenu menu = menus.orderableById(order.getMenuId());
        Instant now = now();
        requireBeforeDeadline(menu, now, "CHANGE_DEADLINE_PASSED", "Changes can be requested until ");
        if (changeRequests.existsByOrderIdAndStatus(orderId, ChangeRequestStatus.PENDING)) {
            throw ApiException.conflict(
                    "CHANGE_PENDING", "You already asked for a change to this order. Please wait for our answer.");
        }
        String proposed = null;
        if (input.kind() == ChangeRequestKind.EDIT) {
            if (input.proposed() == null) {
                throw ApiException.invalidField("proposed", "Send the changed order");
            }
            pricer.price(customerId, menu, input.proposed()); // checks pairs, availability and address now
            proposed = views.toJson(input.proposed());
        }
        changeRequests.save(new OrderChangeRequest(orderId, input.kind(), proposed, now));
        history.save(new OrderStatusHistory(
                orderId,
                order.getStatus(),
                order.getStatus(),
                customerId,
                input.kind() == ChangeRequestKind.EDIT ? "Change requested" : "Cancellation requested",
                now));
        notifications.notifyAdmins(
                NotificationType.CHANGE_REQUESTED,
                "Change request for " + order.getOrderNumber(),
                fullName(customerId) + " asked to " + (input.kind() == ChangeRequestKind.EDIT ? "change" : "cancel")
                        + " their order for " + Texts.day(menu.date()) + ".",
                "/admin/change-requests");
        return views.view(order, now);
    }

    /** BUSINESS_RULES §12: every order waits for an admin, so all admins hear about it. */
    private void notifyAdminsOfNewOrder(CustomerOrder order, OrderableMenu menu, int tiffins) {
        String day = Texts.day(menu.date());
        String name = fullName(order.getCustomerId());
        if (order.getStatus() == OrderStatus.LATE_PLACED) {
            notifications.notifyAdmins(
                    NotificationType.LATE_ORDER_PLACED,
                    "Late order " + order.getOrderNumber(),
                    name + " ordered after the deadline for " + day + ". Confirm or reject it.",
                    ordersLink(menu.date()));
        } else {
            notifications.notifyAdmins(
                    NotificationType.ORDER_PLACED,
                    "New order " + order.getOrderNumber(),
                    name + ": " + tiffins + (tiffins == 1 ? " tiffin" : " tiffins") + " for " + day + ".",
                    ordersLink(menu.date()));
        }
    }

    private String fullName(UUID customerId) {
        return customers.contacts(List.of(customerId)).get(customerId).fullName();
    }

    private static String ordersLink(LocalDate date) {
        return "/admin/orders?date=" + date;
    }

    private CustomerOrder own(UUID customerId, UUID orderId) {
        return orders.findByIdAndCustomerId(orderId, customerId).orElseThrow(() -> ApiException.notFound("Order"));
    }

    private void requireBeforeDeadline(OrderableMenu menu, Instant now, String code, String message) {
        if (!now.isBefore(menu.deadlineAt())) {
            throw ApiException.conflict(code, message + time(menu.deadlineAt()) + ". After that, please call us.");
        }
    }

    private ApiException closed(OrderableMenu menu, Instant now) {
        return !now.isBefore(menu.closingAt())
                ? ApiException.conflict("ORDERING_CLOSED", "Ordering for this day has closed.")
                : ApiException.conflict(
                        "LATE_ORDERS_OFF", "Orders for this day closed at " + time(menu.deadlineAt()) + ".");
    }

    private String time(Instant instant) {
        ZoneId zone = clock.zone();
        return TIME.format(instant.atZone(zone)).toLowerCase(Locale.ENGLISH);
    }

    private Instant now() {
        return clock.now().toInstant();
    }
}
