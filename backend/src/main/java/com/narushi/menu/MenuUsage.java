package com.narushi.menu;

import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * What orders hold on a menu (BUSINESS_RULES §8), implemented by the order module so the menu module can show sold-out
 * states and protect items that orders use, without depending on order tables.
 */
public interface MenuUsage {

    /** Tiffins held by PLACED, CONFIRMED and DELIVERED orders. */
    int heldTiffins(UUID menuId);

    /** Pairs per dish and quantity per extra held by PLACED, CONFIRMED and DELIVERED orders, by menu item id. */
    Map<UUID, Integer> heldByItem(UUID menuId);

    /** Menu items referenced by any order of the menu, whatever its status. */
    Set<UUID> itemsInUse(UUID menuId);
}
