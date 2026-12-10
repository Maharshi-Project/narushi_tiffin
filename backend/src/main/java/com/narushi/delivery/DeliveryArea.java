package com.narushi.delivery;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

/** A pincode the kitchen delivers to, with an optional per-tiffin location charge (BUSINESS_RULES §5, §6). */
@Entity
@Table(name = "delivery_areas")
public class DeliveryArea {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(length = 6, updatable = false)
    @JdbcTypeCode(SqlTypes.CHAR)
    private String pincode;

    private String name;

    private BigDecimal locationCharge = BigDecimal.ZERO;

    @Column(name = "is_active")
    private boolean active = true;

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    protected DeliveryArea() {}

    public DeliveryArea(String pincode, String name, BigDecimal locationCharge) {
        this.pincode = pincode;
        this.name = name;
        this.locationCharge = locationCharge;
    }

    void update(String name, BigDecimal locationCharge, boolean active) {
        this.name = name;
        this.locationCharge = locationCharge;
        this.active = active;
    }

    public UUID getId() {
        return id;
    }

    public String getPincode() {
        return pincode;
    }

    public String getName() {
        return name;
    }

    public BigDecimal getLocationCharge() {
        return locationCharge;
    }

    public boolean isActive() {
        return active;
    }
}
