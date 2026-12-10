package com.narushi.customer;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.type.SqlTypes;

/**
 * A delivery address. Its pincode may not be served yet; serviceability is a lookup against delivery areas
 * (BUSINESS_RULES §6). Addresses are archived, never deleted.
 */
@Entity
@Table(name = "customer_addresses")
public class CustomerAddress {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID customerId;

    private String label;

    private String houseNumber;

    private String buildingOrSociety;

    private String locality;

    private String cityArea;

    @Column(length = 6)
    @JdbcTypeCode(SqlTypes.CHAR)
    private String pincode;

    @Column(name = "is_default")
    private boolean defaultAddress;

    private Instant archivedAt;

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    protected CustomerAddress() {}

    CustomerAddress(UUID customerId, AddressFields fields, boolean defaultAddress) {
        this.customerId = customerId;
        this.defaultAddress = defaultAddress;
        update(fields);
    }

    void update(AddressFields fields) {
        this.label = fields.label() == null || fields.label().isBlank()
                ? null
                : fields.label().strip();
        this.houseNumber = fields.houseNumber().strip();
        this.buildingOrSociety = fields.buildingOrSociety().strip();
        this.locality = fields.locality().strip();
        this.cityArea = fields.cityArea().strip();
        this.pincode = fields.pincode().strip();
    }

    void setDefault(boolean value) {
        this.defaultAddress = value;
    }

    void archive(Instant now) {
        this.archivedAt = now;
        this.defaultAddress = false;
    }

    public UUID getId() {
        return id;
    }

    public UUID getCustomerId() {
        return customerId;
    }

    public String getLabel() {
        return label;
    }

    public String getHouseNumber() {
        return houseNumber;
    }

    public String getBuildingOrSociety() {
        return buildingOrSociety;
    }

    public String getLocality() {
        return locality;
    }

    public String getCityArea() {
        return cityArea;
    }

    public String getPincode() {
        return pincode;
    }

    public boolean isDefaultAddress() {
        return defaultAddress;
    }
}
