package com.narushi.order;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import org.junit.jupiter.api.Test;

class ChangeRequestTests extends OrderTestSupport {

    String confirmedOrder(int halves) throws Exception {
        String id = placeHalf(halves);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", id)).andExpect(status().isOk());
        return id;
    }

    String requestFor(String orderId) throws Exception {
        List<String> ids = JsonPath.read(
                body(mvc.perform(getAs(admin, "/api/admin/change-requests"))),
                "$[?(@.order.order.id == '%s')].request.id".formatted(orderId));
        return ids.getFirst();
    }

    @Test
    void anApprovedCancelRequestCancelsTheConfirmedOrder() throws Exception {
        String id = confirmedOrder(1);
        mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", id))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.changeRequest.status").value("PENDING"))
                .andExpect(jsonPath("$.canRequestChange").value(false));
        mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", id))
                .andExpect(jsonPath("$.code").value("CHANGE_PENDING"));

        mvc.perform(postAs(admin, "/api/admin/change-requests/{id}/approve", requestFor(id)))
                .andExpect(jsonPath("$.order.status").value("CANCELLED"));
        mvc.perform(getAs(customer, "/api/notifications"))
                .andExpect(jsonPath("$.items[*].type").value(hasItem("CHANGE_APPROVED")));
    }

    @Test
    void anApprovedEditReplacesTheOrderAfterCheckingLimits() throws Exception {
        publishMenu(4, null, null, true);
        String id = confirmedOrder(1);
        String bigger = draft(List.of(full(dal, roti, dal, rice, 3)), List.of(extra(jamun, 1)));
        mvc.perform(postJson(
                        customer,
                        "/api/orders/{id}/change-requests",
                        "{\"kind\":\"EDIT\",\"proposed\":%s}".formatted(bigger),
                        id))
                .andExpect(jsonPath("$.changeRequest.proposed.tiffins[0].pairs[0].dishName")
                        .value(org.hamcrest.Matchers.startsWith("Mug Dal")))
                .andExpect(jsonPath("$.tiffins[0].size").value("HALF")); // unchanged until approved

        String requestId = requestFor(id);
        placeHalf(2); // now only 2 tiffins are left besides this order's 1: 3 Full no longer fit
        mvc.perform(postAs(admin, "/api/admin/change-requests/{id}/approve", requestId))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SOLD_OUT"));

        mvc.perform(postJson(admin, "/api/admin/change-requests/{id}/reject", "{\"reason\":\"Sold out\"}", requestId))
                .andExpect(jsonPath("$.order.status").value("CONFIRMED"));
        mvc.perform(getAs(customer, "/api/notifications"))
                .andExpect(jsonPath("$.items[*].type").value(hasItem("CHANGE_REJECTED")));

        String smaller = draft(List.of(full(sabji, roti, dal, rice, 1)), List.of());
        mvc.perform(postJson(
                        customer,
                        "/api/orders/{id}/change-requests",
                        "{\"kind\":\"EDIT\",\"proposed\":%s}".formatted(smaller),
                        id))
                .andExpect(status().isCreated());
        mvc.perform(postAs(admin, "/api/admin/change-requests/{id}/approve", requestFor(id)))
                .andExpect(jsonPath("$.order.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.order.tiffins[0].size").value("FULL"))
                .andExpect(jsonPath("$.order.total").value(90.0));
    }

    @Test
    void anEditRequestMustHoldValidTiffins() throws Exception {
        String id = confirmedOrder(1);
        // Pair order matters: a Full is sabji or dal + bread first, then dal + rice.
        String swapped = draft(List.of(full(dal, rice, sabji, roti, 1)), List.of());
        mvc.perform(postJson(
                        customer,
                        "/api/orders/{id}/change-requests",
                        "{\"kind\":\"EDIT\",\"proposed\":%s}".formatted(swapped),
                        id))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$['fields']['tiffins[0].pairs[0].baseId']")
                        .value("Choose a bread from this day's menu"));
        mvc.perform(getAs(customer, "/api/orders/{id}", id))
                .andExpect(jsonPath("$.changeRequest").doesNotExist());
    }

    @Test
    void changeRequestsCloseAtTheDeadlineAndLapseAtClosingTime() throws Exception {
        String id = confirmedOrder(1);
        mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", id))
                .andExpect(status().isCreated());
        String requestId = requestFor(id);

        String other = confirmedOrder(1);
        at("10:30");
        mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", other))
                .andExpect(jsonPath("$.code").value("CHANGE_DEADLINE_PASSED"));

        at("12:00");
        mvc.perform(getAs(admin, "/api/admin/change-requests"))
                .andExpect(jsonPath("$[*].request.id").value(not(hasItem(requestId))));
        mvc.perform(postAs(admin, "/api/admin/change-requests/{id}/approve", requestId))
                .andExpect(jsonPath("$.code").value("CHANGE_NOT_PENDING"));
        mvc.perform(getAs(customer, "/api/orders/{id}", id))
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.changeRequest.status").value("LAPSED"));
    }

    @Test
    void onlyConfirmedOrdersTakeChangeRequests() throws Exception {
        String id = placeHalf(1);
        mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", id))
                .andExpect(jsonPath("$.code").value("ORDER_NOT_CONFIRMED"));
    }
}
