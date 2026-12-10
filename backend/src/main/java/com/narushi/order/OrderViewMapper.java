package com.narushi.order;

import com.narushi.customer.CustomerService.AddressSnapshot;
import com.narushi.menu.MenuService;
import com.narushi.menu.OrderableMenu;
import com.narushi.order.OrderViews.ChangeRequestView;
import com.narushi.order.OrderViews.ExtraView;
import com.narushi.order.OrderViews.OrderView;
import com.narushi.order.OrderViews.PairView;
import com.narushi.order.OrderViews.ProposedExtra;
import com.narushi.order.OrderViews.ProposedTiffin;
import com.narushi.order.OrderViews.ProposedView;
import com.narushi.order.OrderViews.TiffinView;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Builds {@link OrderView}s; one instance per request so menus are loaded once each. */
@Component
class OrderViewMapper {

    private final MenuService menus;
    private final ChangeRequestRepository changeRequests;
    private final JsonMapper json;

    OrderViewMapper(MenuService menus, ChangeRequestRepository changeRequests, JsonMapper json) {
        this.menus = menus;
        this.changeRequests = changeRequests;
        this.json = json;
    }

    /** Views for many orders, loading each menu and the latest change request of each order once. */
    List<OrderView> views(List<CustomerOrder> orders, Instant now) {
        Map<UUID, OrderableMenu> menuCache = new HashMap<>();
        Map<UUID, OrderChangeRequest> latest = new HashMap<>();
        if (!orders.isEmpty()) {
            for (OrderChangeRequest r : changeRequests.findByOrderIdIn(
                    orders.stream().map(CustomerOrder::getId).toList())) {
                latest.merge(r.getOrderId(), r, (a, b) -> a.getRequestedAt().isAfter(b.getRequestedAt()) ? a : b);
            }
        }
        return orders.stream()
                .map(o -> view(
                        o, menuCache.computeIfAbsent(o.getMenuId(), menus::orderableById), latest.get(o.getId()), now))
                .toList();
    }

    OrderView view(CustomerOrder o, Instant now) {
        return views(List.of(o), now).getFirst();
    }

    OrderView view(CustomerOrder o, OrderableMenu menu, OrderChangeRequest latest, Instant now) {
        boolean beforeDeadline = now.isBefore(menu.deadlineAt());
        boolean pending = latest != null && latest.getStatus() == ChangeRequestStatus.PENDING;
        return new OrderView(
                o.getId(),
                o.getOrderNumber(),
                menu.date(),
                o.getStatus(),
                o.getPlacedAt(),
                o.getConfirmedAt(),
                o.getDeliveredAt(),
                o.getBillId(),
                menu.deadlineAt(),
                menu.closingAt(),
                o.getAddressId(),
                json.readValue(o.getAddressSnapshot(), AddressSnapshot.class),
                o.getDeliveryAreaName(),
                o.getLocationCharge(),
                o.getTotalAmount(),
                o.getCustomerNote(),
                o.getTiffins().stream()
                        .map(t -> new TiffinView(
                                t.getId(),
                                t.getSize(),
                                t.getQuantity(),
                                t.getStandardPrice(),
                                t.getUnitPrice(),
                                t.getPriceNote(),
                                t.getLineTotal(),
                                t.getPairs().stream()
                                        .map(p -> new PairView(
                                                p.getDishMenuItemId(),
                                                p.getBaseMenuItemId(),
                                                p.getDishName(),
                                                p.getBaseName(),
                                                p.getBaseSetSize()))
                                        .toList()))
                        .toList(),
                o.getExtras().stream()
                        .map(e -> new ExtraView(
                                e.getMenuItemId(), e.getName(), e.getUnitPrice(), e.getQuantity(), e.getLineTotal()))
                        .toList(),
                o.getRejectionReason(),
                o.getCancelReason(),
                o.getStatus() == OrderStatus.PLACED && beforeDeadline,
                o.getStatus().unconfirmed(),
                o.getStatus() == OrderStatus.CONFIRMED && beforeDeadline && !pending,
                latest == null ? null : changeRequestView(latest, menu));
    }

    ChangeRequestView changeRequestView(OrderChangeRequest r, OrderableMenu menu) {
        ProposedView proposed = null;
        if (r.getProposedOrder() != null) {
            OrderDraft draft = draft(r);
            proposed = new ProposedView(
                    draft.addressId(),
                    draft.note(),
                    draft.tiffins().stream()
                            .map(t -> new ProposedTiffin(
                                    TiffinSize.ofPairs(t.pairs().size()),
                                    t.quantity(),
                                    t.pairs().stream()
                                            .map(p -> new PairView(
                                                    p.dishId(),
                                                    p.baseId(),
                                                    name(menu, p.dishId()),
                                                    name(menu, p.baseId()),
                                                    setSize(menu, p.baseId())))
                                            .toList()))
                            .toList(),
                    draft.extrasOrEmpty().stream()
                            .map(e -> new ProposedExtra(e.menuItemId(), name(menu, e.menuItemId()), e.quantity()))
                            .toList());
        }
        return new ChangeRequestView(
                r.getId(), r.getKind(), r.getStatus(), proposed, r.getRequestedAt(), r.getDecidedAt(), r.getNote());
    }

    OrderDraft draft(OrderChangeRequest r) {
        return json.readValue(r.getProposedOrder(), OrderDraft.class);
    }

    String toJson(OrderDraft draft) {
        return json.writeValueAsString(draft);
    }

    private static String name(OrderableMenu menu, UUID itemId) {
        OrderableMenu.Item item = menu.items().get(itemId);
        return item == null ? "?" : item.name();
    }

    private static Integer setSize(OrderableMenu menu, UUID itemId) {
        OrderableMenu.Item item = menu.items().get(itemId);
        return item == null ? null : item.setSize();
    }
}
