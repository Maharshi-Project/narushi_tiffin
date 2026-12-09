package com.narushi.settings;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalTime;

/** Times are 24-hour {@code HH:mm} in the business timezone. */
record SettingsRequest(
        @NotBlank(message = "Enter the default deadline") @Pattern(regexp = TIME, message = "Enter a time like 10:30")
        String defaultDeadlineTime,

        @NotBlank(message = "Enter the default closing time")
        @Pattern(regexp = TIME, message = "Enter a time like 12:00")
        String defaultClosingTime,

        @NotNull(message = "Enter the Half tiffin price")
        @DecimalMin(value = "1", message = "Enter a price above zero")
        @DecimalMax(value = "10000", message = "Enter a price up to ₹10,000")
        @Digits(integer = 5, fraction = 2, message = "Enter a price in rupees and paise")
        BigDecimal standardHalfPrice,

        @NotNull(message = "Enter the Full tiffin price")
        @DecimalMin(value = "1", message = "Enter a price above zero")
        @DecimalMax(value = "10000", message = "Enter a price up to ₹10,000")
        @Digits(integer = 5, fraction = 2, message = "Enter a price in rupees and paise")
        BigDecimal standardFullPrice,

        @Size(max = 60, message = "Use at most 60 characters")
        String confirmedByText,

        String whatsappNumber) {

    static final String TIME = "([01][0-9]|2[0-3]):[0-5][0-9]";

    static LocalTime time(String value) {
        return LocalTime.parse(value);
    }
}
