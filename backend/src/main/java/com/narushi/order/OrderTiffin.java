package com.narushi.order;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Identical tiffins of an order grouped with a quantity, with the price charged for each. */
@Entity
@Table(name = "order_tiffins")
public class OrderTiffin {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id", updatable = false)
    private CustomerOrder order;

    @Enumerated(EnumType.STRING)
    private TiffinSize size;

    private int quantity;

    /** Standard price + location charge at the time of ordering. */
    private BigDecimal standardPrice;

    /** What is charged: the standard price, or the admin's price at confirmation. */
    private BigDecimal unitPrice;

    private String priceNote;

    private BigDecimal lineTotal;

    private int sortOrder;

    @OneToMany(mappedBy = "tiffin", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position")
    private List<OrderTiffinPair> pairs = new ArrayList<>();

    protected OrderTiffin() {}

    OrderTiffin(CustomerOrder order, PricedOrder.Tiffin priced, int sortOrder) {
        this.order = order;
        this.size = priced.size();
        this.quantity = priced.quantity();
        this.standardPrice = priced.unitPrice();
        this.unitPrice = priced.unitPrice();
        this.lineTotal = priced.lineTotal();
        this.sortOrder = sortOrder;
        int position = 1;
        for (PricedOrder.Pair p : priced.pairs()) {
            pairs.add(new OrderTiffinPair(this, position++, p));
        }
    }

    /** The admin's price for each of these tiffins, set while confirming (BUSINESS_RULES §7). */
    void changePrice(BigDecimal price, String note) {
        this.unitPrice = price;
        this.priceNote = note == null || note.isBlank() ? null : note.strip();
        this.lineTotal = price.multiply(BigDecimal.valueOf(quantity));
    }

    public UUID getId() {
        return id;
    }

    public TiffinSize getSize() {
        return size;
    }

    public int getQuantity() {
        return quantity;
    }

    public BigDecimal getStandardPrice() {
        return standardPrice;
    }

    public BigDecimal getUnitPrice() {
        return unitPrice;
    }

    public String getPriceNote() {
        return priceNote;
    }

    public BigDecimal getLineTotal() {
        return lineTotal;
    }

    public List<OrderTiffinPair> getPairs() {
        return pairs;
    }
}
