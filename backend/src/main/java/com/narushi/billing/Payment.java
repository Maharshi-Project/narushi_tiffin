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
import java.time.LocalDate;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/** Money the admin received from a customer and checked (BUSINESS_RULES §11, ADR 0005). */
@Entity
@Table(name = "payments")
class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID customerId;

    private BigDecimal amount;

    @Enumerated(EnumType.STRING)
    private PaymentMethod method;

    private LocalDate paidOn;

    private String reference;

    private String notes;

    private UUID recordedBy;

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    protected Payment() {}

    Payment(
            UUID customerId,
            BigDecimal amount,
            PaymentMethod method,
            LocalDate paidOn,
            String reference,
            String notes,
            UUID recordedBy) {
        this.customerId = customerId;
        this.amount = amount;
        this.method = method;
        this.paidOn = paidOn;
        this.reference = reference;
        this.notes = notes;
        this.recordedBy = recordedBy;
    }

    UUID getId() {
        return id;
    }

    UUID getCustomerId() {
        return customerId;
    }

    BigDecimal getAmount() {
        return amount;
    }

    PaymentMethod getMethod() {
        return method;
    }

    LocalDate getPaidOn() {
        return paidOn;
    }

    String getReference() {
        return reference;
    }

    String getNotes() {
        return notes;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
