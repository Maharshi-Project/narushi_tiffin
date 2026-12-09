package com.narushi.common;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

/** Wording for notifications (English only in the MVP; the frontend translates everything else). */
public final class Texts {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEE, d MMM", Locale.ENGLISH);

    private Texts() {}

    /** ₹80, ₹85.50 */
    public static String money(BigDecimal amount) {
        BigDecimal value = amount.setScale(2, RoundingMode.HALF_UP);
        return "₹"
                + (value.stripTrailingZeros().scale() <= 0 ? value.setScale(0).toPlainString() : value.toPlainString());
    }

    public static String day(LocalDate date) {
        return DAY.format(date);
    }
}
