package com.narushi.catalogue;

import java.math.BigDecimal;
import java.util.UUID;

/** A catalogue item as the admin sees it, also used by the menu builder. */
public record CatalogueItemView(
        UUID id, ItemKind kind, String name, String description, Integer setSize, BigDecimal price, boolean active) {

    public static CatalogueItemView of(CatalogueItem item) {
        return new CatalogueItemView(
                item.getId(),
                item.getKind(),
                item.getName(),
                item.getDescription(),
                item.getSetSize(),
                item.getPrice(),
                item.isActive());
    }
}
