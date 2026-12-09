package com.narushi.order;

import com.narushi.customer.CustomerService.AddressSnapshot;
import com.narushi.menu.OrderableMenu;
import java.math.BigDecimal;
import java.util.List;

/** An {@link OrderDraft} checked against a menu and priced on the server (BUSINESS_RULES §5). */
record PricedOrder(
        AddressSnapshot address,
        String addressJson,
        String areaName,
        BigDecimal locationCharge,
        List<Tiffin> tiffins,
        List<Extra> extras) {

    record Pair(OrderableMenu.Item dish, OrderableMenu.Item base) {}

    /** {@code unitPrice} = standard price for the size + the area's location charge. */
    record Tiffin(TiffinSize size, int quantity, BigDecimal unitPrice, BigDecimal lineTotal, List<Pair> pairs) {}

    record Extra(OrderableMenu.Item item, int quantity, BigDecimal lineTotal) {}

    Demand demand() {
        Demand demand = new Demand();
        for (Tiffin t : tiffins) {
            demand.addTiffins(t.quantity());
            for (Pair p : t.pairs()) {
                demand.addItem(p.dish().id(), t.quantity());
            }
        }
        for (Extra e : extras) {
            demand.addItem(e.item().id(), e.quantity());
        }
        return demand;
    }
}
