package com.narushi.billing;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.IsoFields;
import java.time.temporal.TemporalAdjusters;

/** The billing week of a menu date: Monday to Saturday in Asia/Kolkata (BUSINESS_RULES §10, §13). */
public final class BillWeek {

    private BillWeek() {}

    /** The Monday of the date's week. */
    public static LocalDate start(LocalDate date) {
        return date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    /** The Saturday that ends the billing week. */
    public static LocalDate lastServiceDay(LocalDate weekStart) {
        return weekStart.plusDays(5);
    }

    /** {@code W50-2026-C0142}: ISO week, week-based year, customer code. */
    static String billNumber(LocalDate weekStart, String customerCode) {
        return "W%02d-%d-%s"
                .formatted(
                        weekStart.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR),
                        weekStart.get(IsoFields.WEEK_BASED_YEAR),
                        customerCode);
    }
}
