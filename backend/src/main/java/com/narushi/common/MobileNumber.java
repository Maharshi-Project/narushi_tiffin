package com.narushi.common;

import java.util.regex.Pattern;

/** Indian mobile numbers, stored in one canonical form: {@code +91XXXXXXXXXX} (ADR 0006). */
public final class MobileNumber {

    private static final Pattern TEN_DIGIT_MOBILE = Pattern.compile("[6-9][0-9]{9}");

    private MobileNumber() {}

    /**
     * Accepts the usual ways people type a number (spaces, dashes, brackets, +91, 91 or 0 prefix).
     *
     * @throws IllegalArgumentException if it is not a valid Indian mobile number
     */
    public static String normalise(String input) {
        if (input == null) {
            throw new IllegalArgumentException("Mobile number is required");
        }
        String stripped = input.strip();
        if (!stripped.matches("[0-9+()\\-\\s]+")) {
            throw new IllegalArgumentException("Mobile number may contain only digits");
        }
        String digits = stripped.replaceAll("\\D", "");
        if (digits.length() == 12 && digits.startsWith("91")) {
            digits = digits.substring(2);
        } else if (digits.length() == 11 && digits.startsWith("0")) {
            digits = digits.substring(1);
        }
        if (!TEN_DIGIT_MOBILE.matcher(digits).matches()) {
            throw new IllegalArgumentException("Enter a 10-digit Indian mobile number");
        }
        return "+91" + digits;
    }

    /** Normalises a request field, reporting a bad number as a validation error on {@code field}. */
    public static String fromField(String field, String input) {
        try {
            return normalise(input);
        } catch (IllegalArgumentException e) {
            throw ApiException.invalidField(field, e.getMessage());
        }
    }
}
