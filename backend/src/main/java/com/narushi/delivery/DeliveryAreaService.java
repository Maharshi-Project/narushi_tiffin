package com.narushi.delivery;

import com.narushi.common.ApiException;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Pincodes the kitchen serves and their location charges (BUSINESS_RULES §6). Switched off, never deleted. */
@Service
public class DeliveryAreaService {

    private final DeliveryAreaRepository areas;

    DeliveryAreaService(DeliveryAreaRepository areas) {
        this.areas = areas;
    }

    record DeliveryAreaView(UUID id, String pincode, String name, BigDecimal locationCharge, boolean active) {

        static DeliveryAreaView of(DeliveryArea a) {
            return new DeliveryAreaView(a.getId(), a.getPincode(), a.getName(), a.getLocationCharge(), a.isActive());
        }
    }

    /** Name and charge are editable; the pincode is the area's identity, fixed once created. */
    record DeliveryAreaRequest(
            @NotBlank(message = "Enter the pincode")
            @Pattern(regexp = "\\s*[1-9][0-9]{5}\\s*", message = "Enter a 6-digit pincode")
            String pincode,

            @NotBlank(message = "Enter a name for this area") @Size(max = 80, message = "Use at most 80 characters")
            String name,

            @NotNull(message = "Enter the location charge, or 0")
            @DecimalMin(value = "0", message = "The charge cannot be negative")
            @DecimalMax(value = "1000", message = "Enter a charge up to ₹1,000")
            @Digits(integer = 4, fraction = 2, message = "Enter an amount in rupees and paise")
            BigDecimal locationCharge,

            Boolean active) {}

    /** A served pincode's name and per-tiffin location charge (BUSINESS_RULES §5, §6). */
    public record ServedArea(String pincode, String name, BigDecimal locationCharge) {}

    /** The active delivery area for a pincode, if the kitchen delivers there. */
    @Transactional(readOnly = true)
    public java.util.Optional<ServedArea> served(String pincode) {
        return areas.findByPincodeAndActiveTrue(pincode)
                .map(a -> new ServedArea(a.getPincode(), a.getName(), a.getLocationCharge()));
    }

    /** Location charges of the pincodes the kitchen serves, among those given. */
    @Transactional(readOnly = true)
    public java.util.Map<String, BigDecimal> chargesFor(java.util.Collection<String> pincodes) {
        if (pincodes.isEmpty()) {
            return java.util.Map.of();
        }
        return areas.findByActiveTrueAndPincodeIn(pincodes).stream()
                .collect(java.util.stream.Collectors.toMap(DeliveryArea::getPincode, DeliveryArea::getLocationCharge));
    }

    @Transactional(readOnly = true)
    public long activeCount() {
        return areas.countByActiveTrue();
    }

    @Transactional(readOnly = true)
    List<DeliveryAreaView> list() {
        return areas.findAllByOrderByPincodeAsc().stream()
                .map(DeliveryAreaView::of)
                .toList();
    }

    @Transactional
    DeliveryAreaView create(DeliveryAreaRequest request) {
        String pincode = request.pincode().strip();
        if (areas.existsByPincode(pincode)) {
            throw ApiException.invalidField("pincode", "This pincode is already a delivery area");
        }
        DeliveryArea area = new DeliveryArea(pincode, request.name().strip(), request.locationCharge());
        area.update(area.getName(), area.getLocationCharge(), request.active() == null || request.active());
        return DeliveryAreaView.of(areas.save(area));
    }

    @Transactional
    DeliveryAreaView update(UUID id, DeliveryAreaRequest request) {
        DeliveryArea area = areas.findById(id).orElseThrow(() -> ApiException.notFound("Delivery area"));
        if (!area.getPincode().equals(request.pincode().strip())) {
            throw ApiException.invalidField("pincode", "The pincode cannot be changed. Add a new area instead.");
        }
        area.update(request.name().strip(), request.locationCharge(), request.active() == null || request.active());
        return DeliveryAreaView.of(area);
    }
}
