package com.narushi.customer;

import com.narushi.common.ApiException;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.PostLoad;
import jakarta.persistence.PostPersist;
import jakarta.persistence.Table;
import jakarta.persistence.Transient;
import java.time.Instant;
import java.util.Set;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Generated;
import org.hibernate.annotations.UpdateTimestamp;
import org.springframework.data.domain.Persistable;

/** The customer side of a {@code users} row: approval status and customer code. */
@Entity
@Table(name = "customers")
public class Customer implements Persistable<UUID> {

    @Id
    private UUID userId;

    @Generated
    @Column(insertable = false, updatable = false)
    private String customerCode;

    @Enumerated(EnumType.STRING)
    private ApprovalStatus approvalStatus = ApprovalStatus.PENDING;

    private String approvalNote;

    private UUID decidedBy;

    private Instant decidedAt;

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    @Transient
    private boolean isNew = true;

    protected Customer() {}

    Customer(UUID userId) {
        this.userId = userId;
    }

    /** Approves a pending or rejected customer, or unblocks a blocked one. */
    void approve(UUID adminId, Instant now) {
        decide(
                ApprovalStatus.APPROVED,
                Set.of(ApprovalStatus.PENDING, ApprovalStatus.REJECTED, ApprovalStatus.BLOCKED),
                adminId,
                null,
                now);
    }

    void reject(UUID adminId, String note, Instant now) {
        decide(ApprovalStatus.REJECTED, Set.of(ApprovalStatus.PENDING), adminId, note, now);
    }

    void block(UUID adminId, String note, Instant now) {
        decide(ApprovalStatus.BLOCKED, Set.of(ApprovalStatus.APPROVED), adminId, note, now);
    }

    private void decide(
            ApprovalStatus target, Set<ApprovalStatus> allowedFrom, UUID adminId, String note, Instant now) {
        if (!allowedFrom.contains(approvalStatus)) {
            throw ApiException.conflict(
                    "INVALID_APPROVAL_CHANGE", "A " + approvalStatus + " customer cannot become " + target);
        }
        approvalStatus = target;
        approvalNote = note == null || note.isBlank() ? null : note.strip();
        decidedBy = adminId;
        decidedAt = now;
    }

    @Override
    public UUID getId() {
        return userId;
    }

    @Override
    public boolean isNew() {
        return isNew;
    }

    @PostLoad
    @PostPersist
    void markNotNew() {
        isNew = false;
    }

    public String getCustomerCode() {
        return customerCode;
    }

    public ApprovalStatus getApprovalStatus() {
        return approvalStatus;
    }

    public String getApprovalNote() {
        return approvalNote;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
