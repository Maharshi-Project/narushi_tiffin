package com.narushi.customer;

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
            boolean pincodeServed) {

        static AddressView of(CustomerAddress a, boolean served) {
            return new AddressView(
                    a.getId(),
                    a.getLabel(),
                    a.getHouseNumber(),
                    a.getBuildingOrSociety(),
                    a.getLocality(),
                    a.getCityArea(),
                    a.getPincode(),
                    a.isDefaultAddress(),
                    served);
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
