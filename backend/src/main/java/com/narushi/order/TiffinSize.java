package com.narushi.order;

/**
 * A Half tiffin is one pair (sabji or dal + bread); a Full tiffin is that pair plus a dal + rice pair (BUSINESS_RULES
 * §4).
 */
public enum TiffinSize {
    HALF,
    FULL;

    public static TiffinSize ofPairs(int pairs) {
        return switch (pairs) {
            case 1 -> HALF;
            case 2 -> FULL;
            default -> throw new IllegalArgumentException("A tiffin has one or two pairs");
        };
    }
}
