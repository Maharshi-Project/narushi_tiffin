package com.narushi.menu;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * The whole menu as the builder saves it. Times are 24-hour {@code HH:mm} on the menu date in the business timezone;
 * leave them out to keep the current times (or the defaults from settings for a new menu). Items are in display order.
 */
record MenuRequest(
        @Pattern(regexp = TIME, message = "Enter a time like 10:30")
        String deadlineTime,

        @Pattern(regexp = TIME, message = "Enter a time like 12:00")
        String closingTime,

        @NotNull Boolean lateOrdersEnabled,

        @Min(value = 0, message = "The limit cannot be negative") @Max(value = 10000, message = "Enter at most 10000")
        Integer tiffinLimit,

        @NotNull @Size(max = 200) List<@Valid @NotNull Item> items) {

    static final String TIME = "([01][0-9]|2[0-3]):[0-5][0-9]";

    record Item(
            @NotNull UUID catalogueItemId,

            @Min(value = 0, message = "The limit cannot be negative")
            @Max(value = 10000, message = "Enter at most 10000")
            Integer itemLimit,

            @NotNull Boolean available) {}
}
