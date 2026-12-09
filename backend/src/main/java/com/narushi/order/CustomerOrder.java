package com.narushi.order;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

/**
 * A customer's order for one menu (BUSINESS_RULES §4, §7). Names, prices, set sizes, address and location charge are
 * snapshots: later catalogue or area edits never change an order. Orders are never deleted.
 */
@Entity
@Table(name = "orders")
public class CustomerOrder {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(updatable = false)
    private String orderNumber;

    @Column(updatable = false)
    private UUID customerId;

    @Column(updatable = false)
    private UUID menuId;

    @Enumerated(EnumType.STRING)
    private OrderStatus status;

    private UUID addressId;

    @JdbcTypeCode(SqlTypes.JSON)
    private String addressSnapshot;

    @Column(length = 6)
    @JdbcTypeCode(SqlTypes.CHAR)
    private String deliveryPincode;

    private String deliveryAreaName;

    private BigDecimal locationCharge;

    private BigDecimal totalAmount;

    private String customerNote;

    @Column(updatable = false)
    private UUID idempotencyKey;

    @Version
    private int version;

    @Column(updatable = false)
    private Instant placedAt;

    private Instant confirmedAt;
    private UUID confirmedBy;
    private Instant deliveredAt;
    private UUID deliveredBy;
    private UUID billId;
    private Instant cancelledAt;
    private UUID cancelledBy;
    private String cancelReason;
    private Instant rejectedAt;
    private UUID rejectedBy;
    private String rejectionReason;

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder")
    private List<OrderTiffin> tiffins = new ArrayList<>();

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("name")
    private List<OrderExtra> extras = new ArrayList<>();

    protected CustomerOrder() {}

    CustomerOrder(
            String orderNumber,
            UUID customerId,
            UUID menuId,
            OrderStatus status,
            UUID idempotencyKey,
            Instant placedAt) {
        this.orderNumber = orderNumber;
        this.customerId = customerId;
        this.menuId = menuId;
        this.status = status;
        this.idempotencyKey = idempotencyKey;
        this.placedAt = placedAt;
    }

    /** Replaces address, note and all lines with freshly priced ones. */
    void apply(PricedOrder priced, String note) {
        this.addressId = priced.address().id();
        this.addressSnapshot = priced.addressJson();
        this.deliveryPincode = priced.address().pincode();
        this.deliveryAreaName = priced.areaName();
        this.locationCharge = priced.locationCharge();
        this.customerNote = note == null || note.isBlank() ? null : note.strip();
        tiffins.clear();
        extras.clear();
        int sort = 0;
        for (PricedOrder.Tiffin t : priced.tiffins()) {
            tiffins.add(new OrderTiffin(this, t, sort++));
        }
        for (PricedOrder.Extra e : priced.extras()) {
            extras.add(new OrderExtra(this, e));
        }
        recalculateTotal();
    }

    void recalculateTotal() {
        BigDecimal total = BigDecimal.ZERO;
        for (OrderTiffin t : tiffins) {
            total = total.add(t.getLineTotal());
        }
        for (OrderExtra e : extras) {
            total = total.add(e.getLineTotal());
        }
        this.totalAmount = total;
    }

    void confirm(UUID adminId, Instant now) {
        this.status = OrderStatus.CONFIRMED;
        this.confirmedAt = now;
        this.confirmedBy = adminId;
    }

    /** Handed over; joins the customer's open bill for the week (BUSINESS_RULES §7, §10). */
    void deliver(UUID adminId, UUID billId, Instant now) {
        this.status = OrderStatus.DELIVERED;
        this.deliveredAt = now;
        this.deliveredBy = adminId;
        this.billId = billId;
    }

    /** Leaves an open bill after being cancelled. */
    void detachFromBill() {
        this.billId = null;
    }

    void reject(UUID adminId, String reason, Instant now) {
        this.status = OrderStatus.REJECTED;
        this.rejectedAt = now;
        this.rejectedBy = adminId;
        this.rejectionReason = reason == null || reason.isBlank() ? null : reason.strip();
    }

    void cancel(UUID byUserId, String reason, Instant now) {
        this.status = OrderStatus.CANCELLED;
        this.cancelledAt = now;
        this.cancelledBy = byUserId;
        this.cancelReason = reason == null || reason.isBlank() ? null : reason.strip();
    }

    int tiffinCount() {
        return tiffins.stream().mapToInt(OrderTiffin::getQuantity).sum();
    }

    public UUID getId() {
        return id;
    }

    public String getOrderNumber() {
        return orderNumber;
    }

    public UUID getCustomerId() {
        return customerId;
    }

    public UUID getMenuId() {
        return menuId;
    }

    public OrderStatus getStatus() {
        return status;
    }

    public UUID getAddressId() {
        return addressId;
    }

    public String getAddressSnapshot() {
        return addressSnapshot;
    }

    public String getDeliveryPincode() {
        return deliveryPincode;
    }

    public String getDeliveryAreaName() {
        return deliveryAreaName;
    }

    public BigDecimal getLocationCharge() {
        return locationCharge;
    }

    public BigDecimal getTotalAmount() {
        return totalAmount;
    }

    public String getCustomerNote() {
        return customerNote;
    }

    public Instant getPlacedAt() {
        return placedAt;
    }

    public Instant getConfirmedAt() {
        return confirmedAt;
    }

    public Instant getDeliveredAt() {
        return deliveredAt;
    }

    public UUID getBillId() {
        return billId;
    }

    public Instant getCancelledAt() {
        return cancelledAt;
    }

    public String getCancelReason() {
        return cancelReason;
    }

    public UUID getCancelledBy() {
        return cancelledBy;
    }

    public Instant getRejectedAt() {
        return rejectedAt;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public List<OrderTiffin> getTiffins() {
        return tiffins;
    }

    public List<OrderExtra> getExtras() {
        return extras;
    }
}
