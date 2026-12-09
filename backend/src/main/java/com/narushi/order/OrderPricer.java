package com.narushi.order;

import com.narushi.catalogue.ItemKind;
import com.narushi.common.ApiException;
import com.narushi.customer.CustomerService;
import com.narushi.customer.CustomerService.AddressSnapshot;
import com.narushi.delivery.DeliveryAreaService;
import com.narushi.delivery.DeliveryAreaService.ServedArea;
import com.narushi.menu.OrderableMenu;
import com.narushi.settings.BusinessSettings;
import com.narushi.settings.SettingsService;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * Checks an {@link OrderDraft} against a menu and prices it with server data only (BUSINESS_RULES §4, §5): each pair is
 * one available dish + one available base of this menu, the address's pincode must be served, and tiffin price =
 * standard price + location charge.
 */
@Component
class OrderPricer {

    private final CustomerService customers;
    private final DeliveryAreaService deliveryAreas;
    private final SettingsService settings;
    private final JsonMapper json;

    OrderPricer(
            CustomerService customers, DeliveryAreaService deliveryAreas, SettingsService settings, JsonMapper json) {
        this.customers = customers;
        this.deliveryAreas = deliveryAreas;
        this.settings = settings;
        this.json = json;
    }

    PricedOrder price(UUID customerId, OrderableMenu menu, OrderDraft draft) {
        AddressSnapshot address = customers.addressForOrder(customerId, draft.addressId());
        ServedArea area = deliveryAreas
                .served(address.pincode())
                .orElseThrow(() -> ApiException.conflict(
                        "PINCODE_NOT_SERVED",
                        "We don't deliver to " + address.pincode() + " yet. Choose another address."));
        BusinessSettings prices = settings.current();

        // Identical tiffins are grouped into one line with a quantity.
        Map<List<UUID>, Integer> grouped = new LinkedHashMap<>();
        Map<List<UUID>, Integer> firstIndex = new LinkedHashMap<>();
        for (int i = 0; i < draft.tiffins().size(); i++) {
            OrderDraft.TiffinLine line = draft.tiffins().get(i);
            List<UUID> key = new ArrayList<>();
            for (OrderDraft.PairLine p : line.pairs()) {
                key.add(p.dishId());
                key.add(p.baseId());
            }
            grouped.merge(key, line.quantity(), Integer::sum);
            firstIndex.putIfAbsent(key, i);
        }

        List<PricedOrder.Tiffin> tiffins = new ArrayList<>();
        for (Map.Entry<List<UUID>, Integer> entry : grouped.entrySet()) {
            int index = firstIndex.get(entry.getKey());
            List<PricedOrder.Pair> pairs = new ArrayList<>();
            List<OrderDraft.PairLine> lines = draft.tiffins().get(index).pairs();
            for (int p = 0; p < lines.size(); p++) {
                String path = "tiffins[%d].pairs[%d]".formatted(index, p);
                OrderableMenu.Item dish = item(menu, lines.get(p).dishId(), path + ".dishId", "dish");
                OrderableMenu.Item base = item(menu, lines.get(p).baseId(), path + ".baseId", "base");
                pairs.add(new PricedOrder.Pair(dish, base));
            }
            int quantity = entry.getValue();
            if (quantity > 99) {
                throw ApiException.invalidField("tiffins[%d].quantity".formatted(index), "Order at most 99");
            }
            TiffinSize size = TiffinSize.ofPairs(pairs.size());
            BigDecimal standard = size == TiffinSize.HALF ? prices.standardHalfPrice() : prices.standardFullPrice();
            BigDecimal unit = standard.add(area.locationCharge());
            tiffins.add(new PricedOrder.Tiffin(
                    size, quantity, unit, unit.multiply(BigDecimal.valueOf(quantity)), List.copyOf(pairs)));
        }

        Map<UUID, Integer> extraQuantities = new LinkedHashMap<>();
        Map<UUID, Integer> extraIndex = new LinkedHashMap<>();
        List<OrderDraft.ExtraLine> extraLines = draft.extrasOrEmpty();
        for (int i = 0; i < extraLines.size(); i++) {
            extraQuantities.merge(
                    extraLines.get(i).menuItemId(), extraLines.get(i).quantity(), Integer::sum);
            extraIndex.putIfAbsent(extraLines.get(i).menuItemId(), i);
        }
        List<PricedOrder.Extra> extras = new ArrayList<>();
        for (Map.Entry<UUID, Integer> entry : extraQuantities.entrySet()) {
            String path = "extras[%d].menuItemId".formatted(extraIndex.get(entry.getKey()));
            OrderableMenu.Item extra = item(menu, entry.getKey(), path, "extra");
            extras.add(new PricedOrder.Extra(
                    extra, entry.getValue(), extra.price().multiply(BigDecimal.valueOf(entry.getValue()))));
        }

        return new PricedOrder(
                address, json.writeValueAsString(address), area.name(), area.locationCharge(), tiffins, extras);
    }

    /** A menu item of the expected kind that is available today. */
    private static OrderableMenu.Item item(OrderableMenu menu, UUID id, String path, String role) {
        OrderableMenu.Item item = menu.items().get(id);
        boolean rightKind = item != null
                && switch (role) {
                    case "dish" -> item.kind().isDish();
                    case "base" -> item.kind() == ItemKind.BASE;
                    default -> item.kind() == ItemKind.EXTRA;
                };
        if (!rightKind) {
            throw ApiException.invalidField(path, "Choose a " + role + " from this day's menu");
        }
        if (!item.available()) {
            throw ApiException.invalidField(path, item.name() + " is not available today");
        }
        return item;
    }
}
