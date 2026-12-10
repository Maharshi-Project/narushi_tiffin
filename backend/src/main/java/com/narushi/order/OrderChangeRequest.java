package com.narushi.order;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * A customer's request to edit or cancel a confirmed order (BUSINESS_RULES §7). The order stands unchanged until the
 * admin approves; a request still pending at closing time lapses.
 */
@Entity
@Table(name = "order_change_requests")
public class OrderChangeRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID orderId;

    @Enumerated(EnumType.STRING)
    private ChangeRequestKind kind;

    @Enumerated(EnumType.STRING)
    private ChangeRequestStatus status = ChangeRequestStatus.PENDING;

    /** For EDIT: the proposed order as JSON ({@link OrderDraft}). */
    @JdbcTypeCode(SqlTypes.JSON)
    private String proposedOrder;

    private Instant requestedAt;

    private Instant decidedAt;

    private UUID decidedBy;

    private String note;

    protected OrderChangeRequest() {}

    OrderChangeRequest(UUID orderId, ChangeRequestKind kind, String proposedOrder, Instant now) {
        this.orderId = orderId;
        this.kind = kind;
        this.proposedOrder = proposedOrder;
        this.requestedAt = now;
    }

    void decide(ChangeRequestStatus outcome, UUID adminId, String note, Instant now) {
        this.status = outcome;
        this.decidedBy = adminId;
        this.decidedAt = now;
        this.note = note == null || note.isBlank() ? null : note.strip();
    }

    public UUID getId() {
        return id;
    }

    public UUID getOrderId() {
        return orderId;
    }

    public ChangeRequestKind getKind() {
        return kind;
    }

    public ChangeRequestStatus getStatus() {
        return status;
    }

    public String getProposedOrder() {
        return proposedOrder;
    }

    public Instant getRequestedAt() {
        return requestedAt;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }

    public String getNote() {
        return note;
    }
}
