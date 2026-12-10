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
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * Checks an {@link OrderDraft} against a menu and prices it with server data only (BUSINESS_RULES §4, §5): pair 1 of
 * every tiffin is an available sabji or dal + an available bread of this menu, pair 2 (Full only) is an available dal +
 * an available rice, the address's pincode must be served, and tiffin price = standard price + location charge.
 */
@Component
class OrderPricer {

    /** Which item kinds may fill one place in an order, and what to tell the customer otherwise. */
    private record Slot(Set<ItemKind> kinds, String message) {}

    /** Dish of pair 1 (Half and Full), then dish of pair 2 (Full only). */
    private static final List<Slot> DISH_SLOTS = List.of(
            new Slot(EnumSet.of(ItemKind.SABJI, ItemKind.DAL), "Choose a sabji or dal from this day's menu"),
            new Slot(EnumSet.of(ItemKind.DAL), "Choose a dal from this day's menu"));

    /** Base of pair 1 (Half and Full), then base of pair 2 (Full only). */
    private static final List<Slot> BASE_SLOTS = List.of(
            new Slot(EnumSet.of(ItemKind.BREAD), "Choose a bread from this day's menu"),
            new Slot(EnumSet.of(ItemKind.RICE), "Choose a rice from this day's menu"));

    private static final Slot EXTRA_SLOT = new Slot(EnumSet.of(ItemKind.EXTRA), "Choose an extra from this day's menu");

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
            if (lines.isEmpty() || lines.size() > DISH_SLOTS.size()) {
                throw ApiException.invalidField("tiffins[%d].pairs".formatted(index), "A tiffin has one or two pairs");
            }
            for (int p = 0; p < lines.size(); p++) {
                String path = "tiffins[%d].pairs[%d]".formatted(index, p);
                OrderableMenu.Item dish = item(menu, lines.get(p).dishId(), path + ".dishId", DISH_SLOTS.get(p));
                OrderableMenu.Item base = item(menu, lines.get(p).baseId(), path + ".baseId", BASE_SLOTS.get(p));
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
            OrderableMenu.Item extra = item(menu, entry.getKey(), path, EXTRA_SLOT);
            extras.add(new PricedOrder.Extra(
                    extra, entry.getValue(), extra.price().multiply(BigDecimal.valueOf(entry.getValue()))));
        }

        return new PricedOrder(
                address, json.writeValueAsString(address), area.name(), area.locationCharge(), tiffins, extras);
    }

    /** A menu item of this day's menu, of a kind that fits {@code slot}, that is available today. */
    private static OrderableMenu.Item item(OrderableMenu menu, UUID id, String path, Slot slot) {
        OrderableMenu.Item item = menu.items().get(id);
        if (item == null || !slot.kinds().contains(item.kind())) {
            throw ApiException.invalidField(path, slot.message());
        }
        if (!item.available()) {
            throw ApiException.invalidField(path, item.name() + " is not available today");
        }
        return item;
    }
}
