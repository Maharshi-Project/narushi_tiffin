package com.narushi.catalogue;

import com.narushi.common.ApiException;
import java.math.BigDecimal;
import java.util.Collection;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The catalogue of dishes, breads, rice and extras (BUSINESS_RULES §3). Items are switched off, never deleted. */
@Service
public class CatalogueService {

    private static final UUID NO_ID = new UUID(0, 0);

    private final CatalogueItemRepository items;

    CatalogueService(CatalogueItemRepository items) {
        this.items = items;
    }

    @Transactional(readOnly = true)
    List<CatalogueItemView> search(ItemKind kind, String query, boolean includeInactive) {
        String pattern = query == null || query.isBlank()
                ? null
                : "%" + query.strip().toLowerCase(Locale.ROOT).replace("%", "").replace("_", "") + "%";
        return items.search(kind, includeInactive, pattern).stream()
                .map(CatalogueItemView::of)
                .toList();
    }

    @Transactional
    CatalogueItemView create(CatalogueItemRequest request) {
        CatalogueItem item = new CatalogueItem(request.kind());
        apply(item, request);
        return CatalogueItemView.of(items.save(item));
    }

    @Transactional
    CatalogueItemView update(UUID id, CatalogueItemRequest request) {
        CatalogueItem item = items.findById(id).orElseThrow(() -> ApiException.notFound("Catalogue item"));
        if (request.kind() != item.getKind()) {
            throw ApiException.invalidField("kind", "The kind of an item cannot be changed. Add a new item instead.");
        }
        apply(item, request);
        return CatalogueItemView.of(item);
    }

    /** Items by id, for the menu builder and public menu. */
    @Transactional(readOnly = true)
    public Map<UUID, CatalogueItemView> findAll(Collection<UUID> ids) {
        return items.findAllById(ids).stream()
                .map(CatalogueItemView::of)
                .collect(Collectors.toMap(CatalogueItemView::id, Function.identity()));
    }

    /** Switched-on items per kind, for the admin dashboard. Kinds with no items are present with zero. */
    @Transactional(readOnly = true)
    public Map<ItemKind, Long> activeCounts() {
        Map<ItemKind, Long> counts = new EnumMap<>(ItemKind.class);
        for (ItemKind kind : ItemKind.values()) {
            counts.put(kind, 0L);
        }
        for (Object[] row : items.countActiveByKind()) {
            counts.put((ItemKind) row[0], (Long) row[1]);
        }
        return counts;
    }

    private void apply(CatalogueItem item, CatalogueItemRequest request) {
        ItemKind kind = request.kind();
        String name = request.name().strip();
        if (items.nameTaken(kind, name, item.getId() == null ? NO_ID : item.getId())) {
            throw ApiException.invalidField("name", "There is already an item with this name");
        }
        Integer setSize = request.setSize();
        if (setSize != null && kind != ItemKind.BREAD) {
            throw ApiException.invalidField("setSize", "Only breads have a set size");
        }
        BigDecimal price = request.price();
        if (kind == ItemKind.EXTRA && price == null) {
            throw ApiException.invalidField("price", "Enter the price of this extra");
        }
        if (kind != ItemKind.EXTRA && price != null) {
            throw ApiException.invalidField("price", "Only extras have their own price");
        }
        String description =
                request.description() == null || request.description().isBlank()
                        ? null
                        : request.description().strip();
        boolean active = request.active() == null || request.active();
        item.update(name, description, setSize, price, active);
    }
}
