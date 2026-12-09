package com.narushi.order;

import com.narushi.common.ApiException;
import com.narushi.menu.MenuUsage;
import com.narushi.menu.OrderableMenu;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Tiffin, dish and extra limits (BUSINESS_RULES §8). Callers hold the menu row lock, so the sums cannot change
 * between checking and saving: concurrent orders cannot oversell.
 */
@Component
class OrderCapacity implements MenuUsage {

    static final UUID NONE = new UUID(0, 0);

    private final OrderRepository orders;

    OrderCapacity(OrderRepository orders) {
        this.orders = orders;
    }

    @Override
    @Transactional(readOnly = true)
    public int heldTiffins(UUID menuId) {
        return (int) orders.heldTiffins(menuId, NONE);
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, Integer> heldByItem(UUID menuId) {
        return held(menuId, NONE);
    }

    @Override
    @Transactional(readOnly = true)
    public Set<UUID> itemsInUse(UUID menuId) {
        Set<UUID> ids = new HashSet<>();
        for (Object id : orders.itemsInUse(menuId)) {
            ids.add(UUID.fromString(id.toString()));
        }
        return ids;
    }

    /** Refuses the demand if it would take any limit past its maximum, not counting {@code excludeOrderId}. */
    void check(OrderableMenu menu, Demand demand, UUID excludeOrderId) {
        if (menu.tiffinLimit() != null && demand.tiffins() > 0) {
            long held = orders.heldTiffins(menu.id(), excludeOrderId);
            if (held + demand.tiffins() > menu.tiffinLimit()) {
                throw ApiException.conflict(
                        "SOLD_OUT",
                        held >= menu.tiffinLimit()
                                ? "Sorry! Today's tiffins are sold out. Thank you for your support!"
                                : "Not enough tiffins are left for this order. Please order fewer.");
            }
        }
        Map<UUID, Integer> held = null;
        for (Map.Entry<UUID, Integer> want : demand.items().entrySet()) {
            OrderableMenu.Item item = menu.items().get(want.getKey());
            if (item == null || item.itemLimit() == null) {
                continue;
            }
            if (held == null) {
                held = held(menu.id(), excludeOrderId);
            }
            int already = held.getOrDefault(item.id(), 0);
            if (already + want.getValue() > item.itemLimit()) {
                throw ApiException.conflict(
                        "SOLD_OUT",
                        already >= item.itemLimit()
                                ? item.name() + " is sold out. Please choose something else."
                                : "Not enough " + item.name() + " is left for this order. Please order fewer.");
            }
        }
    }

    private Map<UUID, Integer> held(UUID menuId, UUID exclude) {
        Map<UUID, Integer> held = new HashMap<>();
        for (Object[] row : orders.heldByItem(menuId, exclude)) {
            held.merge(UUID.fromString(row[0].toString()), ((Number) row[1]).intValue(), Integer::sum);
        }
        return held;
    }
}
