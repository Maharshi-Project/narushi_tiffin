package com.narushi.order;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;

/** An extra on an order, at its catalogue price when ordered (extras never carry a location charge). */
@Entity
@Table(name = "order_extras")
public class OrderExtra {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", updatable = false)
    private CustomerOrder order;

    private UUID menuItemId;

    private String name;

    private BigDecimal unitPrice;

    private int quantity;

    private BigDecimal lineTotal;

    protected OrderExtra() {}

    OrderExtra(CustomerOrder order, PricedOrder.Extra priced) {
        this.order = order;
        this.menuItemId = priced.item().id();
        this.name = priced.item().name();
        this.unitPrice = priced.item().price();
        this.quantity = priced.quantity();
        this.lineTotal = priced.lineTotal();
    }

    public UUID getMenuItemId() {
        return menuItemId;
    }

    public String getName() {
        return name;
    }

    public BigDecimal getUnitPrice() {
        return unitPrice;
    }

    public int getQuantity() {
        return quantity;
    }

    public BigDecimal getLineTotal() {
        return lineTotal;
    }
}
