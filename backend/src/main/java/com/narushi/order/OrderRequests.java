package com.narushi.order;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Request bodies of the order endpoints. */
final class OrderRequests {

    private OrderRequests() {}

    /** Checkout. The idempotency key makes a repeated submission return the first order (BUSINESS_RULES §14). */
    record PlaceOrder(
            @NotNull LocalDate menuDate,
            @NotNull UUID idempotencyKey,
            @NotNull @Valid OrderDraft order) {}

    record ChangeRequestInput(
            @NotNull ChangeRequestKind kind, @Valid OrderDraft proposed) {}

    record PriceChange(
            @NotNull UUID tiffinId,

            @NotNull
            @DecimalMin(value = "0", message = "The price cannot be negative")
            @DecimalMax(value = "10000", message = "Enter a price up to ₹10,000")
            @Digits(integer = 5, fraction = 2, message = "Enter a price in rupees and paise")
            BigDecimal unitPrice,

            @Size(max = 200, message = "Use at most 200 characters")
            String note) {}

    record Confirm(@Size(max = 20) List<@Valid @NotNull PriceChange> prices) {}

    record Reason(
            @Size(max = 500, message = "Use at most 500 characters")
            String reason) {}

    /** Admin cancellation always needs a reason the customer will see (BUSINESS_RULES §7). */
    record CancelInput(
            @NotBlank(message = "Enter a reason the customer will see")
            @Size(max = 500, message = "Use at most 500 characters")
            String reason) {}

    /** Bulk admin cancellation of a day's confirmed orders, with one reason the customers will see. */
    record CancelMany(
            @NotEmpty(message = "Choose at least one order") @Size(max = 2000)
            List<@NotNull UUID> orderIds,

            @NotBlank(message = "Enter a reason the customer will see")
            @Size(max = 500, message = "Use at most 500 characters")
            String reason) {}

    record DeliverMany(@NotNull @Size(max = 2000) List<@NotNull UUID> orderIds) {}

    record ConfirmAll(@NotNull @Size(max = 2000) List<@NotNull UUID> orderIds) {}
}
