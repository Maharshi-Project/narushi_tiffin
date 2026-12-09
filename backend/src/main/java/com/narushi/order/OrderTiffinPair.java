package com.narushi.order;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.util.UUID;

/** One dish + one base in a tiffin, with names and set size copied from the menu. */
@Entity
@Table(name = "order_tiffin_pairs")
public class OrderTiffinPair {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_tiffin_id", updatable = false)
    private OrderTiffin tiffin;

    private int position;

    private UUID dishMenuItemId;

    private UUID baseMenuItemId;

    private String dishName;

    private String baseName;

    private Integer baseSetSize;

    protected OrderTiffinPair() {}

    OrderTiffinPair(OrderTiffin tiffin, int position, PricedOrder.Pair pair) {
        this.tiffin = tiffin;
        this.position = position;
        this.dishMenuItemId = pair.dish().id();
        this.baseMenuItemId = pair.base().id();
        this.dishName = pair.dish().name();
        this.baseName = pair.base().name();
        this.baseSetSize = pair.base().setSize();
    }

    public int getPosition() {
        return position;
    }

    public UUID getDishMenuItemId() {
        return dishMenuItemId;
    }

    public UUID getBaseMenuItemId() {
        return baseMenuItemId;
    }

    public String getDishName() {
        return dishName;
    }

    public String getBaseName() {
        return baseName;
    }

    public Integer getBaseSetSize() {
        return baseSetSize;
    }
}
