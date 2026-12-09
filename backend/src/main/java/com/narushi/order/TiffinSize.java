package com.narushi.order;

/** A Half tiffin is one pair, a Full tiffin two (BUSINESS_RULES §4). */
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
