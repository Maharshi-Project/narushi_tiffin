package com.narushi.catalogue;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/**
 * A dish, base or extra the kitchen can put on a menu. Never deleted, only switched off; edits affect future menus
 * only because orders keep their own copies (BUSINESS_RULES §3).
 */
@Entity
@Table(name = "catalogue_items")
public class CatalogueItem {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Enumerated(EnumType.STRING)
    @Column(updatable = false)
    private ItemKind kind;

    private String name;

    private String description;

    private Integer setSize;

    private BigDecimal price;

    @Column(name = "is_active")
    private boolean active = true;

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    protected CatalogueItem() {}

    CatalogueItem(ItemKind kind) {
        this.kind = kind;
    }

    void update(String name, String description, Integer setSize, BigDecimal price, boolean active) {
        this.name = name;
        this.description = description;
        this.setSize = setSize;
        this.price = price;
        this.active = active;
    }

    public UUID getId() {
        return id;
    }

    public ItemKind getKind() {
        return kind;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public Integer getSetSize() {
        return setSize;
    }

    public BigDecimal getPrice() {
        return price;
    }

    public boolean isActive() {
        return active;
    }
}
