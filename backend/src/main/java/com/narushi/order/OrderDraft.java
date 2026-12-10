package com.narushi.order;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

/**
 * What a customer orders for one menu: address, note, tiffins (each one or two pairs of menu item ids) and extras.
 * Used for checkout, edits and edit change requests. Prices are never sent by the client.
 */
public record OrderDraft(
        @NotNull(message = "Choose a delivery address") UUID addressId,

        @Size(max = 300, message = "Use at most 300 characters")
        String note,

        @NotNull @Size(min = 1, max = 20, message = "Add at least one tiffin")
        List<@Valid @NotNull TiffinLine> tiffins,

        @Size(max = 20) List<@Valid @NotNull ExtraLine> extras) {

    public record PairLine(@NotNull UUID dishId, @NotNull UUID baseId) {}

    public record TiffinLine(
            @NotNull @Size(min = 1, max = 2, message = "A tiffin has one or two pairs")
            List<@Valid @NotNull PairLine> pairs,

            @NotNull @Min(value = 1, message = "Order at least 1") @Max(value = 99, message = "Order at most 99")
            Integer quantity) {}

    public record ExtraLine(
            @NotNull UUID menuItemId,

            @NotNull @Min(value = 1, message = "Order at least 1") @Max(value = 99, message = "Order at most 99")
            Integer quantity) {}

    public List<ExtraLine> extrasOrEmpty() {
        return extras == null ? List.of() : extras;
    }
}
