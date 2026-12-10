package com.narushi.menu;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.UUID;

/**
 * A catalogue item selected for one menu, with its on/off switch and optional limit (pairs for dishes, quantity for
 * extras). The menu builder never edits the catalogue item itself (BUSINESS_RULES §3).
 */
@Entity
@Table(name = "menu_items")
public class MenuItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "menu_id", updatable = false)
    private Menu menu;

    @Column(updatable = false)
    private UUID catalogueItemId;

    private Integer itemLimit;

    @Column(name = "is_available")
    private boolean available = true;

    private int sortOrder;

    protected MenuItem() {}

    MenuItem(Menu menu, UUID catalogueItemId) {
        this.menu = menu;
        this.catalogueItemId = catalogueItemId;
    }

    void update(Integer itemLimit, boolean available, int sortOrder) {
        this.itemLimit = itemLimit;
        this.available = available;
        this.sortOrder = sortOrder;
    }

    public UUID getId() {
        return id;
    }

    public UUID getCatalogueItemId() {
        return catalogueItemId;
    }

    public Integer getItemLimit() {
        return itemLimit;
    }

    public boolean isAvailable() {
        return available;
    }

    public int getSortOrder() {
        return sortOrder;
    }
}
