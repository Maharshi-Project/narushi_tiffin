package com.narushi.order;

import static com.narushi.order.Concurrently.codes;
import static com.narushi.order.Concurrently.statuses;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.RequestBuilder;

/**
 * BUSINESS_RULES §8: concurrent submissions, late-order confirmations and edit approvals never take a tiffin, dish or
 * extra limit past its maximum. Every request is released at the same moment from its own thread.
 */
class ConcurrencyTests extends OrderTestSupport {

    List<MvcResult> race(List<RequestBuilder> requests) throws Exception {
        return Concurrently.perform(mvc, requests);
    }

    List<RequestBuilder> placements(int count, String draft) {
        List<RequestBuilder> requests = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            requests.add(postJson(customer, "/api/orders", placeJson(draft)));
        }
        return requests;
    }

    int heldOf(String menuItemId) throws Exception {
        List<Integer> held = JsonPath.read(
                body(mvc.perform(getAs(admin, "/api/admin/menus/{date}", day))),
                "$.items[?(@.id == '%s')].held".formatted(menuItemId));
        return held.getFirst();
    }

    int heldTiffins() throws Exception {
        return JsonPath.read(body(mvc.perform(getAs(admin, "/api/admin/menus/{date}", day))), "$.heldTiffins");
    }

    @Test
    void concurrentOrdersNeverTakeADishPastItsLimit() throws Exception {
        publishMenu(null, 4, null, true);
        // A Full uses the dish once (sev tomato + roti, then dal + rice).
        List<MvcResult> results = race(placements(8, draft(List.of(full(sabji, roti, dal, rice, 1)), List.of())));

        assertThat(statuses(results)).filteredOn(s -> s == 201).hasSize(4);
        assertThat(codes(results)).hasSize(4).containsOnly("SOLD_OUT");
        assertThat(heldOf(sabji)).isEqualTo(4);
        publicMenu().andExpect(jsonPath("$.dishes[0].soldOut").value(true));
    }

    /** BUSINESS_RULES §14: a double-tapped checkout sends the same idempotency key twice at once. */
    @Test
    void theSameCheckoutSentManyTimesAtOnceCreatesOneOrderAndReturnsItToEveryCall() throws Exception {
        String json = placeJson(draft(List.of(half(sabji, roti, 1)), List.of()), java.util.UUID.randomUUID());
        List<RequestBuilder> requests = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            requests.add(postJson(customer, "/api/orders", json));
        }
        List<MvcResult> results = race(requests);

        assertThat(statuses(results)).containsOnly(201);
        List<String> ids = new ArrayList<>();
        for (MvcResult r : results) {
            ids.add(JsonPath.read(r.getResponse().getContentAsString(), "$.id"));
        }
        assertThat(ids).containsOnly(ids.getFirst());
        mvc.perform(getAs(customer, "/api/orders"))
                .andExpect(jsonPath("$.length()").value(1));
        assertThat(heldTiffins()).isEqualTo(1);
    }

    @Test
    void concurrentOrdersNeverTakeAnExtraPastItsLimit() throws Exception {
        publishMenu(null, null, 3, true);
        List<MvcResult> results = race(placements(8, draft(List.of(half(dal, roti, 1)), List.of(extra(jamun, 1)))));

        assertThat(statuses(results)).filteredOn(s -> s == 201).hasSize(3);
        assertThat(codes(results)).hasSize(5).containsOnly("SOLD_OUT");
        assertThat(heldOf(jamun)).isEqualTo(3);
        publicMenu().andExpect(jsonPath("$.extras[0].soldOut").value(true));
    }

    @Test
    void concurrentOrdersNeverTakeTheTiffinLimitPastItsMaximumWithMixedSizes() throws Exception {
        publishMenu(5, null, null, true);
        // Half and Full count one tiffin each; two tiffins per order, so at most two orders fit in five.
        List<RequestBuilder> requests = new ArrayList<>(placements(
                3, draft(List.of(half(sabji, roti, 1), full(dal, roti, dal, rice, 1)), List.of())));
        requests.addAll(placements(3, draft(List.of(half(sabji, roti, 2)), List.of())));
        List<MvcResult> results = race(requests);

        assertThat(statuses(results)).filteredOn(s -> s == 201).hasSize(2);
        assertThat(heldTiffins()).isEqualTo(4);
    }

    @Test
    void concurrentLateConfirmationsNeverOversell() throws Exception {
        publishMenu(3, null, null, true);
        placeHalf(1); // a regular order already holds one of the three
        at("11:00");
        List<RequestBuilder> confirms = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            confirms.add(postAs(admin, "/api/admin/orders/{id}/confirm", placeHalf(1)));
        }
        assertThat(heldTiffins()).isEqualTo(1); // late orders hold nothing until confirmed

        List<MvcResult> results = race(confirms);

        assertThat(statuses(results)).filteredOn(s -> s == 200).hasSize(2);
        assertThat(codes(results)).hasSize(2).containsOnly("SOLD_OUT");
        assertThat(heldTiffins()).isEqualTo(3);
        mvc.perform(getAs(admin, "/api/admin/orders?date={d}&status=LATE_PLACED", day))
                .andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void concurrentLateConfirmationsCheckDishAndExtraLimitsToo() throws Exception {
        publishMenu(null, 2, 2, true);
        at("11:00");
        String draft = draft(List.of(half(sabji, roti, 1)), List.of(extra(jamun, 1)));
        List<RequestBuilder> confirms = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            String id = JsonPath.read(body(place(customer, draft).andExpect(status().isCreated())), "$.id");
            confirms.add(postAs(admin, "/api/admin/orders/{id}/confirm", id));
        }
        List<MvcResult> results = race(confirms);

        assertThat(statuses(results)).filteredOn(s -> s == 200).hasSize(2);
        assertThat(heldOf(sabji)).isEqualTo(2);
        assertThat(heldOf(jamun)).isEqualTo(2);
    }

    @Test
    void confirmingTheSameLateOrderTwiceAtOnceConfirmsItOnce() throws Exception {
        at("11:00");
        String id = placeHalf(1);
        at("11:05"); // the admin confirms later; same-instant history rows would have no defined order
        List<RequestBuilder> confirms = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            confirms.add(postAs(admin, "/api/admin/orders/{id}/confirm", id));
        }
        List<MvcResult> results = race(confirms);

        assertThat(statuses(results)).filteredOn(s -> s == 200).hasSize(1);
        assertThat(statuses(results)).filteredOn(s -> s == 409).hasSize(3);
        List<String> history =
                JsonPath.read(body(mvc.perform(getAs(admin, "/api/admin/orders/{id}", id))), "$.history[*].newStatus");
        assertThat(history).containsExactly("LATE_PLACED", "CONFIRMED");
        List<String> types = JsonPath.read(body(mvc.perform(getAs(customer, "/api/notifications"))), "$.items[*].type");
        assertThat(types).containsOnlyOnce("ORDER_CONFIRMED");
    }

    String confirmedOrderWithEditRequest(String proposed) throws Exception {
        String id = placeHalf(1);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", id)).andExpect(status().isOk());
        mvc.perform(postJson(
                        customer,
                        "/api/orders/{id}/change-requests",
                        "{\"kind\":\"EDIT\",\"proposed\":%s}".formatted(proposed),
                        id))
                .andExpect(status().isCreated());
        return id;
    }

    String requestFor(String orderId) throws Exception {
        List<String> ids = JsonPath.read(
                body(mvc.perform(getAs(admin, "/api/admin/change-requests"))),
                "$[?(@.order.order.id == '%s')].request.id".formatted(orderId));
        return ids.getFirst();
    }

    @Test
    void concurrentEditApprovalsNeverOversell() throws Exception {
        publishMenu(null, 3, null, true);
        // Two confirmed orders hold one sev tomato each; each asks for two. Only one more fits.
        String twoSabji = draft(List.of(half(sabji, roti, 2)), List.of());
        String a = confirmedOrderWithEditRequest(twoSabji);
        String b = confirmedOrderWithEditRequest(twoSabji);

        List<MvcResult> results = race(List.of(
                postAs(admin, "/api/admin/change-requests/{id}/approve", requestFor(a)),
                postAs(admin, "/api/admin/change-requests/{id}/approve", requestFor(b))));

        assertThat(statuses(results)).containsExactlyInAnyOrder(200, 409);
        assertThat(codes(results)).containsExactly("SOLD_OUT");
        assertThat(heldOf(sabji)).isEqualTo(3);
    }

    @Test
    void approvingAndRejectingTheSameRequestAtOnceDecidesItOnce() throws Exception {
        String id = placeHalf(1);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", id)).andExpect(status().isOk());
        mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", id))
                .andExpect(status().isCreated());
        String requestId = requestFor(id);

        List<MvcResult> results = race(List.of(
                postAs(admin, "/api/admin/change-requests/{id}/approve", requestId),
                postJson(admin, "/api/admin/change-requests/{id}/reject", "{\"reason\":\"No\"}", requestId),
                postAs(admin, "/api/admin/change-requests/{id}/approve", requestId),
                postJson(admin, "/api/admin/change-requests/{id}/reject", "{\"reason\":\"No\"}", requestId)));

        assertThat(statuses(results)).filteredOn(s -> s == 200).hasSize(1);
        assertThat(statuses(results)).filteredOn(s -> s == 409).hasSize(3);
        String order = body(mvc.perform(getAs(customer, "/api/orders/{id}", id)));
        String requestStatus = JsonPath.read(order, "$.changeRequest.status");
        String orderStatus = JsonPath.read(order, "$.status");
        // The order and the request tell the same story.
        assertThat(orderStatus).isEqualTo(requestStatus.equals("APPROVED") ? "CANCELLED" : "CONFIRMED");
        List<String> types = JsonPath.read(body(mvc.perform(getAs(customer, "/api/notifications"))), "$.items[*].type");
        assertThat(types.stream().filter(t -> t.startsWith("CHANGE_"))).hasSize(1);
    }
}
