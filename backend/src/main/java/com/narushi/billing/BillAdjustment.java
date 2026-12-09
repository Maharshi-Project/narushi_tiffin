package com.narushi.billing;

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

/** A credit (negative) or charge (positive) on a bill (BUSINESS_RULES §10). Never edited or deleted. */
@Entity
@Table(name = "bill_adjustments")
class BillAdjustment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID billId;

    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    private AdjustmentKind kind;

    private String reason;

    private UUID orderId;

    private UUID relatedBillId;

    private UUID createdBy;

    private Instant createdAt;

    protected BillAdjustment() {}

    BillAdjustment(
            UUID billId,
            BigDecimal amount,
            AdjustmentKind kind,
            String reason,
            UUID orderId,
            UUID relatedBillId,
            UUID createdBy,
            Instant now) {
        this.billId = billId;
        this.amount = amount;
        this.kind = kind;
        this.reason = reason;
        this.orderId = orderId;
        this.relatedBillId = relatedBillId;
        this.createdBy = createdBy;
        this.createdAt = now;
    }

    UUID getId() {
        return id;
    }

    UUID getBillId() {
        return billId;
    }

    BigDecimal getAmount() {
        return amount;
    }

    AdjustmentKind getKind() {
        return kind;
    }

    String getReason() {
        return reason;
    }

    UUID getOrderId() {
        return orderId;
    }

    UUID getRelatedBillId() {
        return relatedBillId;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
