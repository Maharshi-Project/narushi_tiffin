package com.narushi.order;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/** What an order needs from a menu's limits: tiffins, pairs per dish and quantity per extra (BUSINESS_RULES §8). */
final class Demand {

    private int tiffins;
    private final Map<UUID, Integer> items = new HashMap<>();

    void addTiffins(int count) {
        tiffins += count;
    }

    void addItem(UUID menuItemId, int count) {
        items.merge(menuItemId, count, Integer::sum);
    }

    int tiffins() {
        return tiffins;
    }

    Map<UUID, Integer> items() {
        return items;
    }

    static Demand of(CustomerOrder order) {
        Demand demand = new Demand();
        for (OrderTiffin t : order.getTiffins()) {
            demand.addTiffins(t.getQuantity());
            for (OrderTiffinPair p : t.getPairs()) {
                demand.addItem(p.getDishMenuItemId(), t.getQuantity());
            }
        }
        for (OrderExtra e : order.getExtras()) {
            demand.addItem(e.getMenuItemId(), e.getQuantity());
        }
        return demand;
    }
}
