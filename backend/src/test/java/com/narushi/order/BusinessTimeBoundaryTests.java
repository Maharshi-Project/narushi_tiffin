package com.narushi.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.narushi.billing.BillWeek;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

/**
 * BUSINESS_RULES §1, §7, §10, §11 at the exact moments, in Asia/Kolkata (UTC+5:30): orders before the deadline are
 * Placed and from it onwards Late placed; from closing time nothing can be ordered; a day and a billing week end at
 * midnight in Kolkata, which is 18:30 UTC of the previous date.
 */
class BusinessTimeBoundaryTests extends BillingTestSupport {

    @Autowired
    OrderSweeper sweeper;

    /** Moves the test clock to a time in Kolkata on a date. */
    void at(LocalDate date, String time) {
        testClock.set(date.atTime(LocalTime.parse(time)).atZone(IST).toInstant());
    }

    LocalDate utcDate() {
        return testClock.instant().atZone(ZoneOffset.UTC).toLocalDate();
    }

    ResultActions placeOne() throws Exception {
        return place(customer, draft(List.of(half(sabji, roti, 1)), List.of()));
    }

    @Test
    void theDefaultDeadlineAndClosingTimeAreKolkataTimes() throws Exception {
        publicMenu()
                .andExpect(jsonPath("$.deadlineAt").value(day + "T05:00:00Z"))
                .andExpect(jsonPath("$.closingAt").value(day + "T06:30:00Z"));
    }

    @Test
    void oneSecondBeforeTheDeadlineIsPlacedAndTheDeadlineItselfIsLate() throws Exception {
        at("10:29:59");
        placeOne()
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PLACED"));
        publicMenu().andExpect(jsonPath("$.orderingState").value("OPEN"));

        // "From it onwards they are Late placed": the deadline itself is late.
        at("10:30");
        placeOne()
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("LATE_PLACED"));
        publicMenu().andExpect(jsonPath("$.orderingState").value("LATE"));

        at("11:59:59");
        placeOne()
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("LATE_PLACED"));

        // "From it onwards no order of any kind": closing time itself is closed.
        at("12:00");
        placeOne()
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORDERING_CLOSED"))
                .andExpect(jsonPath("$.detail").value("Ordering for this day has closed."));
        publicMenu().andExpect(jsonPath("$.orderingState").value("CLOSED"));
        at("18:00");
        placeOne().andExpect(jsonPath("$.code").value("ORDERING_CLOSED"));
    }

    @Test
    void withLateOrdersOffTheDeadlineClosesOrdering() throws Exception {
        publishMenu(null, null, null, false);
        at("10:29:59");
        placeOne().andExpect(jsonPath("$.status").value("PLACED"));
        at("10:30");
        placeOne()
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LATE_ORDERS_OFF"))
                .andExpect(jsonPath("$.detail").value("Orders for this day closed at 10:30 am."));
        publicMenu().andExpect(jsonPath("$.orderingState").value("CLOSED"));
        at("11:59:59");
        placeOne().andExpect(jsonPath("$.code").value("LATE_ORDERS_OFF"));
        at("12:00");
        placeOne().andExpect(jsonPath("$.code").value("ORDERING_CLOSED"));
    }

    @Test
    void editsAndChangeRequestsAreAllowedUntilOneSecondBeforeTheDeadline() throws Exception {
        String placed = placeHalf(1);
        String confirmed = placeHalf(1);
        confirm(confirmed);
        String edit = draft(List.of(half(sabji, roti, 2)), List.of());

        at("10:29:59");
        mvc.perform(putJson(customer, "/api/orders/{id}", edit, placed)).andExpect(status().isOk());
        mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", confirmed))
                .andExpect(status().isCreated());

        String other = placeHalf(1);
        String otherConfirmed = placeHalf(1);
        confirm(otherConfirmed);
        at("10:30");
        mvc.perform(putJson(customer, "/api/orders/{id}", edit, other))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EDIT_DEADLINE_PASSED"))
                .andExpect(jsonPath("$.detail")
                        .value("Orders can be changed until 10:30 am. After that, please call us."));
        mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", otherConfirmed))
                .andExpect(jsonPath("$.code").value("CHANGE_DEADLINE_PASSED"));
        // An unconfirmed order can still be cancelled after the deadline.
        mvc.perform(postAs(customer, "/api/orders/{id}/cancel", other))
                .andExpect(jsonPath("$.status").value("CANCELLED"));
    }

    @Test
    void theMenuDayEndsAtMidnightInKolkataNotInUtc() throws Exception {
        String unconfirmed = placeHalf(1);
        String confirmed = placeHalf(1);
        confirm(confirmed);
        LocalDate next = day.plusDays(1);

        at(day, "23:59:59");
        sweeper.sweep();
        mvc.perform(getAs(customer, "/api/orders/{id}", unconfirmed))
                .andExpect(jsonPath("$.status").value("PLACED"));

        // 00:00 IST is 18:30 UTC of the menu date, which has not ended in UTC.
        at(next, "00:00");
        assertThat(utcDate()).isEqualTo(day);
        sweeper.sweep();
        mvc.perform(getAs(customer, "/api/orders/{id}", unconfirmed))
                .andExpect(jsonPath("$.status").value("EXPIRED"));
        // A confirmed order never expires; it can still be delivered the next morning.
        at(next, "00:30");
        deliver(confirmed);
        mvc.perform(getAs(customer, "/api/orders/{id}", confirmed))
                .andExpect(jsonPath("$.status").value("DELIVERED"));
    }

    @Test
    void anOrderCanBeMarkedDeliveredFromMidnightInKolkataOfItsDay() throws Exception {
        // Ordered and confirmed the evening before.
        at(day.minusDays(1), "18:00");
        String id = placeHalf(1);
        confirm(id);

        at(day.minusDays(1), "23:59:59");
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/deliver", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DELIVERY_TOO_EARLY"));

        // 00:00 IST on the menu day is still the previous date in UTC.
        at(day, "00:00");
        assertThat(utcDate()).isEqualTo(day.minusDays(1));
        deliver(id);
    }

    @Test
    void theBillingWeekRunsMondayToSaturdayInKolkata() throws Exception {
        LocalDate monday = BillWeek.start(day);
        LocalDate saturday = monday.plusDays(5);
        LocalDate nextMonday = monday.plusWeeks(1);
        assertThat(monday.getDayOfWeek()).isEqualTo(DayOfWeek.MONDAY);

        useDay(saturday);
        String saturdayBill = billIdOf(deliveredHalf());
        useDay(nextMonday);
        String mondayBill = billIdOf(deliveredHalf());
        assertThat(mondayBill).isNotEqualTo(saturdayBill);
        mvc.perform(getAs(customer, "/api/bills/{id}", saturdayBill))
                .andExpect(jsonPath("$.bill.weekStart").value(monday.toString()))
                .andExpect(jsonPath("$.bill.weekEnd").value(saturday.toString()));
        mvc.perform(getAs(customer, "/api/bills/{id}", mondayBill))
                .andExpect(jsonPath("$.bill.weekStart").value(nextMonday.toString()));

        // The week is over at midnight IST after Saturday (18:30 UTC on Saturday), not at midnight UTC.
        at(saturday, "23:59:59");
        mvc.perform(postAs(admin, "/api/admin/bills/{id}/finalise", saturdayBill))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CANNOT_FINALISE"));
        at(saturday.plusDays(1), "00:00");
        assertThat(utcDate()).isEqualTo(saturday);
        mvc.perform(postAs(admin, "/api/admin/bills/{id}/finalise", saturdayBill))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bill.status").value("FINALISED"));
    }

    @Test
    void aPaymentDatedTodayInKolkataIsNotInTheFutureEvenWhenUtcIsStillYesterday() throws Exception {
        deliveredHalf();
        at(day.plusDays(1), "00:30");
        assertThat(utcDate()).isEqualTo(day);
        String today = """
                {"customerId":"%s","amount":10,"method":"CASH","paidOn":"%s"}""".formatted(userId(customer), day.plusDays(1));
        mvc.perform(postJson(admin, "/api/admin/payments", today)).andExpect(status().isCreated());
        String tomorrow =
                today.replace(day.plusDays(1).toString(), day.plusDays(2).toString());
        mvc.perform(postJson(admin, "/api/admin/payments", tomorrow))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.paidOn").value("The date cannot be in the future"));
    }

    @Test
    void justAfterMidnightInKolkataTheUpcomingMenusStartFromTheKolkataDate() throws Exception {
        at(day, "00:30");
        assertThat(utcDate()).isEqualTo(day.minusDays(1));
        String json = mvc.perform(get("/api/public/menus"))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        List<String> dates = JsonPath.read(json, "$[*].date");
        assertThat(dates)
                .contains(day.toString())
                .allMatch(d -> !LocalDate.parse(d).isBefore(day));
        publicMenu().andExpect(jsonPath("$.orderingState").value("OPEN"));
    }
}
