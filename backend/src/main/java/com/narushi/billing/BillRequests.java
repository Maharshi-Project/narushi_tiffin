package com.narushi.billing;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

/** Request bodies of the billing endpoints. */
final class BillRequests {

    private BillRequests() {}

    enum AdjustmentType {
        CREDIT,
        CHARGE
    }

    record AdjustmentInput(
            @NotNull(message = "Choose credit or charge") AdjustmentType type,

            @NotNull(message = "Enter an amount")
            @DecimalMin(value = "0.01", message = "Enter an amount above ₹0")
            @DecimalMax(value = "100000", message = "Enter an amount up to ₹1,00,000")
            @Digits(integer = 6, fraction = 2, message = "Enter an amount in rupees and paise")
            BigDecimal amount,

            @NotBlank(message = "Enter a reason the customer will see")
            @Size(max = 300, message = "Use at most 300 characters")
            String reason) {}

    record PaymentInput(
            @NotNull UUID customerId,

            @NotNull(message = "Enter the amount received")
            @DecimalMin(value = "0.01", message = "Enter an amount above ₹0")
            @DecimalMax(value = "1000000", message = "Enter an amount up to ₹10,00,000")
            @Digits(integer = 7, fraction = 2, message = "Enter an amount in rupees and paise")
            BigDecimal amount,

            @NotNull(message = "Choose cash or UPI") PaymentMethod method,

            @NotNull(message = "Enter the date it was paid") LocalDate paidOn,

            @Size(max = 100, message = "Use at most 100 characters")
            String reference,

            @Size(max = 300, message = "Use at most 300 characters")
            String notes) {}

    record FinaliseWeek(@NotNull LocalDate weekStart) {}
}
