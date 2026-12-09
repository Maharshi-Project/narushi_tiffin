package com.narushi.payment;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.UpdateTimestamp;

/** How customers pay (BUSINESS_RULES §11): one row. {@code qrObjectKey} names the stored original QR image. */
@Entity
@Table(name = "business_payment_settings")
class PaymentSettings {

    static final short ROW = 1;

    @Id
    private Short id;

    private String upiId;

    private String displayName;

    private String qrObjectKey;

    private String qrOriginalFilename;

    private String qrContentType;

    @Column(name = "is_enabled")
    private boolean enabled;

    private UUID updatedBy;

    @UpdateTimestamp
    private Instant updatedAt;

    protected PaymentSettings() {}

    void update(String upiId, String displayName, boolean enabled, UUID adminId) {
        this.upiId = upiId;
        this.displayName = displayName;
        this.enabled = enabled;
        this.updatedBy = adminId;
    }

    void replaceQr(String objectKey, String originalFilename, String contentType, UUID adminId) {
        this.qrObjectKey = objectKey;
        this.qrOriginalFilename = originalFilename;
        this.qrContentType = contentType;
        this.updatedBy = adminId;
    }

    String getUpiId() {
        return upiId;
    }

    String getDisplayName() {
        return displayName;
    }

    String getQrObjectKey() {
        return qrObjectKey;
    }

    String getQrOriginalFilename() {
        return qrOriginalFilename;
    }

    String getQrContentType() {
        return qrContentType;
    }

    boolean isEnabled() {
        return enabled;
    }

    Instant getUpdatedAt() {
        return updatedAt;
    }
}
