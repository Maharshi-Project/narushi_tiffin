package com.narushi.catalogue;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/**
 * Fields the admin edits on a catalogue item. {@code kind} is fixed once the item exists; kind-specific rules (set size
 * for bases, price for extras) are checked by {@link CatalogueService}.
 */
record CatalogueItemRequest(
        @NotNull(message = "Choose what kind of item this is")
        ItemKind kind,

        @NotBlank(message = "Enter a name") @Size(max = 80, message = "Use at most 80 characters")
        String name,

        @Size(max = 300, message = "Use at most 300 characters")
        String description,

        @Min(value = 1, message = "Enter at least 1 piece") @Max(value = 50, message = "Enter at most 50 pieces")
        Integer setSize,

        @DecimalMin(value = "0.01", message = "Enter a price above zero")
        @DecimalMax(value = "10000", message = "Enter a price up to ₹10,000")
        @Digits(integer = 5, fraction = 2, message = "Enter a price in rupees and paise")
        BigDecimal price,

        Boolean active) {}
