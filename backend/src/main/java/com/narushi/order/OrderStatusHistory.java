package com.narushi.order;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** Every status change, price change and change-request decision on an order. */
@Entity
@Table(name = "order_status_history")
public class OrderStatusHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID orderId;

    private String oldStatus;

    private String newStatus;

    private UUID changedBy;

    private String note;

    private Instant createdAt;

    protected OrderStatusHistory() {}

    OrderStatusHistory(UUID orderId, OrderStatus from, OrderStatus to, UUID changedBy, String note, Instant now) {
        this.orderId = orderId;
        this.oldStatus = from == null ? null : from.name();
        this.newStatus = to.name();
        this.changedBy = changedBy;
        this.note = note;
        this.createdAt = now;
    }

    public String getOldStatus() {
        return oldStatus;
    }

    public String getNewStatus() {
        return newStatus;
    }

    public UUID getChangedBy() {
        return changedBy;
    }

    public String getNote() {
        return note;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
