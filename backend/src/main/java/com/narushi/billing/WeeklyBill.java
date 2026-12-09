package com.narushi.billing;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/**
 * A customer's bill for one week (BUSINESS_RULES §10). Its totals are derived from the delivered orders on it, its
 * adjustments and the payments applied to it; nothing is cached here.
 */
@Entity
@Table(name = "weekly_bills")
class WeeklyBill {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(updatable = false)
    private String billNumber;

    @Column(updatable = false)
    private UUID customerId;

    @Column(updatable = false)
    private LocalDate weekStart;

    @Enumerated(EnumType.STRING)
    private BillStatus status;

    private Instant finalisedAt;
    private UUID finalisedBy;

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    protected WeeklyBill() {}

    WeeklyBill(String billNumber, UUID customerId, LocalDate weekStart) {
        this.billNumber = billNumber;
        this.customerId = customerId;
        this.weekStart = weekStart;
        this.status = BillStatus.OPEN;
    }

    void finalise(UUID adminId, Instant now) {
        this.status = BillStatus.FINALISED;
        this.finalisedAt = now;
        this.finalisedBy = adminId;
    }

    boolean isOpen() {
        return status == BillStatus.OPEN;
    }

    UUID getId() {
        return id;
    }

    String getBillNumber() {
        return billNumber;
    }

    UUID getCustomerId() {
        return customerId;
    }

    LocalDate getWeekStart() {
        return weekStart;
    }

    BillStatus getStatus() {
        return status;
    }

    Instant getFinalisedAt() {
        return finalisedAt;
    }
}
