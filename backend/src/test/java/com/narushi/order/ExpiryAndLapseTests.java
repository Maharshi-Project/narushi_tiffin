package com.narushi.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * BUSINESS_RULES §7: unconfirmed orders expire when their menu date ends (Asia/Kolkata), pending change requests lapse
 * at closing time. The sweep runs at startup, on a schedule and before reads (at most every 30 seconds), and an order
 * or request past its moment can never be decided afterwards, even before the next sweep has run.
 */
class ExpiryAndLapseTests extends OrderTestSupport {

    @Autowired
    OrderSweeper sweeper;

    /** Midnight in Asia/Kolkata after the menu day, plus the given seconds (negative: before it). */
    void midnightAfterTheDay(int seconds) {
        testClock.set(day.plusDays(1).atStartOfDay(IST).toInstant().plusSeconds(seconds));
    }

    String statusOf(String orderId) throws Exception {
        return JsonPath.read(body(mvc.perform(getAs(customer, "/api/orders/{id}", orderId))), "$.status");
    }

    List<String> historyOf(String orderId) throws Exception {
        return JsonPath.read(
                body(mvc.perform(getAs(admin, "/api/admin/orders/{id}", orderId))), "$.history[*].newStatus");
    }

    String requestFor(String orderId) throws Exception {
        List<String> ids = JsonPath.read(
                body(mvc.perform(getAs(admin, "/api/admin/change-requests"))),
                "$[?(@.order.order.id == '%s')].request.id".formatted(orderId));
        return ids.getFirst();
    }

    String confirmedWithCancelRequest() throws Exception {
        String id = placeHalf(1);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", id)).andExpect(status().isOk());
        mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", id))
                .andExpect(status().isCreated());
        return id;
    }

    @Test
    void theStartupSweepExpiresOnlyUnconfirmedOrdersOnceAtMidnightInKolkata() throws Exception {
        String placed = placeHalf(1);
        String confirmed = placeHalf(1);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", confirmed)).andExpect(status().isOk());
        String cancelled = placeHalf(1);
        mvc.perform(postAs(customer, "/api/orders/{id}/cancel", cancelled)).andExpect(status().isOk());
        at("11:00");
        String late = placeHalf(1);

        // 23:59:59 IST is 18:29:59 UTC on the same date: nothing is due yet.
        midnightAfterTheDay(-1);
        sweeper.onStartup();
        assertThat(statusOf(placed)).isEqualTo("PLACED");
        assertThat(statusOf(late)).isEqualTo("LATE_PLACED");

        // Midnight IST is still 18:30 UTC of the menu date: the day has ended in Kolkata.
        midnightAfterTheDay(0);
        assertThat(testClock.instant().atZone(java.time.ZoneOffset.UTC).toLocalDate())
                .isEqualTo(day);
        sweeper.onStartup();
        assertThat(statusOf(placed)).isEqualTo("EXPIRED");
        assertThat(statusOf(late)).isEqualTo("EXPIRED");
        assertThat(statusOf(confirmed)).isEqualTo("CONFIRMED");
        assertThat(statusOf(cancelled)).isEqualTo("CANCELLED");

        // Running it again (schedule, another instance starting) changes nothing.
        sweeper.onSchedule();
        sweeper.sweep();
        // (The expiry row is stamped by the database clock, not the test clock, so only the contents are compared.)
        assertThat(historyOf(placed)).containsExactlyInAnyOrder("PLACED", "EXPIRED");
        assertThat(historyOf(late)).containsExactlyInAnyOrder("LATE_PLACED", "EXPIRED");
    }

    @Test
    void expiredOrdersCannotBeConfirmedRejectedOrCancelled() throws Exception {
        String id = placeHalf(1);
        midnightAfterTheDay(60);
        sweeper.sweep();

        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORDER_NOT_UNCONFIRMED"));
        mvc.perform(postJson(admin, "/api/admin/orders/{id}/reject", "{\"reason\":\"x\"}", id))
                .andExpect(jsonPath("$.code").value("ORDER_NOT_UNCONFIRMED"));
        mvc.perform(postAs(customer, "/api/orders/{id}/cancel", id))
                .andExpect(jsonPath("$.code").value("ORDER_NOT_CANCELLABLE"));
        mvc.perform(postJson(admin, "/api/admin/orders/{id}/cancel", "{\"reason\":\"x\"}", id))
                .andExpect(jsonPath("$.code").value("ORDER_NOT_CANCELLABLE"));
        assertThat(statusOf(id)).isEqualTo("EXPIRED");
    }

    /** The read-time sweep runs at most every 30 seconds; the menu day may end in between. */
    @Test
    void anOrderPastItsDayCannotBeConfirmedOrRejectedBeforeTheNextSweep() throws Exception {
        String toConfirm = placeHalf(1);
        String toReject = placeHalf(1);
        midnightAfterTheDay(-10);
        sweeper.sweep();
        midnightAfterTheDay(5);

        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", toConfirm))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORDER_NOT_UNCONFIRMED"));
        mvc.perform(postJson(admin, "/api/admin/orders/{id}/reject", "{\"reason\":\"x\"}", toReject))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORDER_NOT_UNCONFIRMED"));
        assertThat(statusOf(toConfirm)).isEqualTo("EXPIRED");
        assertThat(statusOf(toReject)).isEqualTo("EXPIRED");
    }

    @Test
    void aPendingRequestLapsesAtClosingTimeAndTheOrderStands() throws Exception {
        String id = confirmedWithCancelRequest();
        String requestId = requestFor(id);

        at("11:59:59");
        sweeper.sweep();
        mvc.perform(getAs(customer, "/api/orders/{id}", id))
                .andExpect(jsonPath("$.changeRequest.status").value("PENDING"));

        at("12:00");
        sweeper.sweep();
        mvc.perform(getAs(customer, "/api/orders/{id}", id))
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.changeRequest.status").value("LAPSED"));
        mvc.perform(getAs(admin, "/api/admin/change-requests"))
                .andExpect(jsonPath("$[*].request.id").value(not(hasItem(requestId))));
        mvc.perform(postAs(admin, "/api/admin/change-requests/{id}/approve", requestId))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CHANGE_NOT_PENDING"))
                .andExpect(jsonPath("$.detail").value("This request lapsed at closing time."));
        mvc.perform(postJson(admin, "/api/admin/change-requests/{id}/reject", "{\"reason\":\"x\"}", requestId))
                .andExpect(jsonPath("$.code").value("CHANGE_NOT_PENDING"));
        // Too late for a new request as well.
        mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", id))
                .andExpect(jsonPath("$.code").value("CHANGE_DEADLINE_PASSED"));
    }

    /** The read-time sweep runs at most every 30 seconds; closing time may pass in between. */
    @Test
    void aRequestPastClosingTimeCannotBeDecidedBeforeTheNextSweep() throws Exception {
        String toApprove = confirmedWithCancelRequest();
        String toReject = confirmedWithCancelRequest();
        String approveId = requestFor(toApprove);
        String rejectId = requestFor(toReject);
        at("11:59:50");
        sweeper.sweep();
        at("12:00:05");

        mvc.perform(postAs(admin, "/api/admin/change-requests/{id}/approve", approveId))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CHANGE_NOT_PENDING"));
        mvc.perform(postJson(admin, "/api/admin/change-requests/{id}/reject", "{\"reason\":\"x\"}", rejectId))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CHANGE_NOT_PENDING"));
        for (String id : List.of(toApprove, toReject)) {
            mvc.perform(getAs(customer, "/api/orders/{id}", id))
                    .andExpect(jsonPath("$.status").value("CONFIRMED"))
                    .andExpect(jsonPath("$.changeRequest.status").value("LAPSED"));
        }
    }

    @Test
    void aLapsedEditKeepsTheOrderAndItsShareOfTheLimits() throws Exception {
        publishMenu(3, null, null, true);
        String id = placeHalf(1);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", id)).andExpect(status().isOk());
        mvc.perform(postJson(
                        customer,
                        "/api/orders/{id}/change-requests",
                        "{\"kind\":\"EDIT\",\"proposed\":%s}"
                                .formatted(draft(List.of(half(sabji, roti, 3)), List.of())),
                        id))
                .andExpect(status().isCreated());
        at("12:00");
        sweeper.sweep();
        mvc.perform(getAs(customer, "/api/orders/{id}", id))
                .andExpect(jsonPath("$.tiffins[0].quantity").value(1))
                .andExpect(jsonPath("$.changeRequest.status").value("LAPSED"));
        mvc.perform(getAs(admin, "/api/admin/menus/{date}", day))
                .andExpect(jsonPath("$.heldTiffins").value(1));
        assertThat(Instant.parse(JsonPath.read(
                        body(mvc.perform(getAs(customer, "/api/orders/{id}", id))), "$.changeRequest.decidedAt")))
                .isEqualTo(day.atTime(12, 0).atZone(IST).toInstant());
    }
}
