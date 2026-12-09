package com.narushi.customer;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** The address a customer types at signup or in their profile. */
public record AddressFields(
        @Size(max = 30, message = "Use at most 30 characters")
        String label,

        @NotBlank(message = "Enter your house or flat number") @Size(max = 60)
        String houseNumber,

        @NotBlank(message = "Enter your building, society or company name") @Size(max = 120)
        String buildingOrSociety,

        @NotBlank(message = "Enter your locality") @Size(max = 120)
        String locality,

        @NotBlank(message = "Enter your city area") @Size(max = 120)
        String cityArea,

        @NotBlank(message = "Enter your pincode")
        @Pattern(regexp = "\\s*[1-9][0-9]{5}\\s*", message = "Enter a 6-digit pincode")
        String pincode) {}
