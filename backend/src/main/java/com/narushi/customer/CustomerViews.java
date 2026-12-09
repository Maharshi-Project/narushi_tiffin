package com.narushi.customer;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/** Response shapes of the customer endpoints. */
final class CustomerViews {

    private CustomerViews() {}

    record AddressView(
            UUID id,
            String label,
            String houseNumber,
            String buildingOrSociety,
            String locality,
            String cityArea,
            String pincode,
            boolean isDefault,
            boolean pincodeServed,
            BigDecimal locationCharge) {

        /** {@code charge} is the area's location charge, or null when the pincode is not served. */
        static AddressView of(CustomerAddress a, BigDecimal charge) {
            return new AddressView(
                    a.getId(),
                    a.getLabel(),
                    a.getHouseNumber(),
                    a.getBuildingOrSociety(),
                    a.getLocality(),
                    a.getCityArea(),
                    a.getPincode(),
                    a.isDefaultAddress(),
                    charge != null,
                    charge);
        }
    }

    record CustomerPart(String customerCode, ApprovalStatus approvalStatus, String approvalNote) {}

    record MeView(
            UUID id, String mobile, String fullName, String role, boolean mustChangePassword, CustomerPart customer) {}

    /** One row of the admin's customer list, with the default address and whether its pincode is served yet. */
    record AdminCustomerView(
            UUID id,
            String customerCode,
            String fullName,
            String mobile,
            ApprovalStatus approvalStatus,
            String approvalNote,
            Instant signedUpAt,
            Instant decidedAt,
            AddressView defaultAddress) {}
}
