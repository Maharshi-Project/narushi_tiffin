package com.narushi.order;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.narushi.billing.BillWeek;
import java.time.LocalDate;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;

/**
 * Like {@link OrderTestSupport}, but the menu is on a Wednesday in a week no other test uses, so each test owns its
 * billing weeks. Half Sev Tomato + Roti costs ₹70 (₹60 + ₹10 location charge).
 */
abstract class BillingTestSupport extends OrderTestSupport {

    private static final AtomicInteger NEXT_WEEK = new AtomicInteger();

    @BeforeEach
    void ownWeek() throws Exception {
        LocalDate base = LocalDate.now(IST).plusDays(4000).plusWeeks(3L * NEXT_WEEK.getAndIncrement());
        useDay(BillWeek.start(base).plusDays(2));
    }

    /** Publishes the same menu on another day and makes it the current one. */
    void useDay(LocalDate date) throws Exception {
        day = date;
        at("09:00");
        publishMenu(null, null, null, true);
    }

    /** Places, confirms and (at 13:00 on the day) delivers a Half order; returns its id. */
    String deliveredHalf() throws Exception {
        at("09:00");
        String id = placeHalf(1);
        confirm(id);
        at("13:00");
        deliver(id);
        return id;
    }

    void confirm(String orderId) throws Exception {
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", orderId)).andExpect(status().isOk());
    }

    void deliver(String orderId) throws Exception {
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/deliver", orderId)).andExpect(status().isOk());
    }

    String billIdOf(String orderId) throws Exception {
        return JsonPath.read(body(mvc.perform(getAs(customer, "/api/orders/{id}", orderId))), "$.billId");
    }

    /** Moves the clock to the Sunday after the current day's billing week, when its bills can be finalised. */
    void sundayAfterTheWeek() {
        testClock.set(BillWeek.start(day).plusDays(6).atTime(10, 0).atZone(IST).toInstant());
    }

    String paymentJson(Session who, String amount) {
        return """
                {"customerId":"%s","amount":%s,"method":"UPI","paidOn":"%s","reference":"UTR123"}""".formatted(userId(who), amount, day);
    }
}
