package com.narushi.order;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import org.junit.jupiter.api.Test;

class OrderLifecycleTests extends OrderTestSupport {

    @Test
    void customersEditPlacedOrdersUntilTheDeadline() throws Exception {
        String id = placeHalf(1);
        // Two sev tomato + roti pairs are not a Full: the edit is refused and the order is unchanged.
        mvc.perform(putJson(
                        customer, "/api/orders/{id}", draft(List.of(full(sabji, roti, sabji, roti, 1)), List.of()), id))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$['fields']['tiffins[0].pairs[1].dishId']")
                        .value("Choose a dal from this day's menu"));
        mvc.perform(getAs(customer, "/api/orders/{id}", id))
                .andExpect(jsonPath("$.tiffins[0].size").value("HALF"));
        mvc.perform(putJson(
                        customer, "/api/orders/{id}", draft(List.of(full(sabji, roti, dal, rice, 2)), List.of()), id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PLACED"))
                .andExpect(jsonPath("$.tiffins[0].size").value("FULL"))
                .andExpect(jsonPath("$.total").value(180.0));
        at("10:30");
        mvc.perform(putJson(customer, "/api/orders/{id}", draft(List.of(half(sabji, roti, 1)), List.of()), id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EDIT_DEADLINE_PASSED"));
        // …but can still cancel it while it is unconfirmed.
        mvc.perform(postAs(customer, "/api/orders/{id}/cancel", id))
                .andExpect(jsonPath("$.status").value("CANCELLED"));
    }

    @Test
    void lateOrdersCanBeCancelledButNotEdited() throws Exception {
        at("11:00");
        String id = placeHalf(1);
        mvc.perform(putJson(customer, "/api/orders/{id}", draft(List.of(half(sabji, roti, 2)), List.of()), id))
                .andExpect(jsonPath("$.code").value("ORDER_NOT_EDITABLE"));
        mvc.perform(postAs(customer, "/api/orders/{id}/cancel", id)).andExpect(status().isOk());
    }

    @Test
    void customersSeeOnlyTheirOwnOrders() throws Exception {
        String id = placeHalf(1);
        Session other = approvedCustomer(PINCODE);
        mvc.perform(getAs(other, "/api/orders/{id}", id)).andExpect(status().isNotFound());
        mvc.perform(postAs(other, "/api/orders/{id}/cancel", id)).andExpect(status().isNotFound());
        mvc.perform(getAs(other, "/api/orders")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void adminConfirmsWithAPriceChangeAndTheCustomerIsTold() throws Exception {
        String id = placeHalf(2);
        String tiffinId = JsonPath.read(body(mvc.perform(getAs(customer, "/api/orders/{id}", id))), "$.tiffins[0].id");
        mvc.perform(postJson(admin, "/api/admin/orders/{id}/confirm", """
                        {"prices":[{"tiffinId":"%s","unitPrice":55,"note":"Regular customer"}]}""".formatted(tiffinId), id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.order.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.order.tiffins[0].standardPrice").value(70.0))
                .andExpect(jsonPath("$.order.tiffins[0].unitPrice").value(55.0))
                .andExpect(jsonPath("$.order.total").value(110.0))
                .andExpect(jsonPath("$.customer.mobile").value(customer.mobile()))
                .andExpect(jsonPath("$.history[1].note").value("Price changed: Half ×2: ₹70 → ₹55 (Regular customer)"));

        mvc.perform(getAs(customer, "/api/notifications"))
                .andExpect(jsonPath("$.unread").value(1))
                .andExpect(jsonPath("$.items[0].type").value("ORDER_CONFIRMED"))
                .andExpect(jsonPath("$.items[0].body").value(org.hamcrest.Matchers.containsString("Total ₹110")));
        mvc.perform(postAs(customer, "/api/notifications/read-all")).andExpect(status().isNoContent());
        mvc.perform(getAs(customer, "/api/notifications"))
                .andExpect(jsonPath("$.unread").value(0));

        mvc.perform(postAs(customer, "/api/orders/{id}/cancel", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORDER_NOT_CANCELLABLE"));
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", id))
                .andExpect(jsonPath("$.code").value("ORDER_NOT_UNCONFIRMED"));
    }

    @Test
    void adminRejectsWithAReason() throws Exception {
        String id = placeHalf(1);
        mvc.perform(postJson(admin, "/api/admin/orders/{id}/reject", "{\"reason\":\"No delivery today\"}", id))
                .andExpect(jsonPath("$.order.status").value("REJECTED"));
        mvc.perform(getAs(customer, "/api/orders/{id}", id))
                .andExpect(jsonPath("$.rejectionReason").value("No delivery today"));
        mvc.perform(getAs(customer, "/api/notifications"))
                .andExpect(jsonPath("$.items[0].type").value("ORDER_REJECTED"))
                .andExpect(
                        jsonPath("$.items[0].body").value(org.hamcrest.Matchers.endsWith("Reason: No delivery today")));
    }

    @Test
    void confirmAllConfirmsThePlacedOrdersShownInThePopupOnly() throws Exception {
        String a = placeHalf(2);
        String b = JsonPath.read(
                body(place(customer, draft(List.of(full(sabji, roti, dal, rice, 1)), List.of(extra(jamun, 1))))),
                "$.id");
        at("11:00");
        String late = placeHalf(1);

        String preview = body(mvc.perform(getAs(admin, "/api/admin/menus/{date}/confirm-all", day))
                .andExpect(jsonPath("$.orderIds", hasSize(2)))
                .andExpect(jsonPath("$.summary.tiffins").value(3))
                .andExpect(jsonPath("$.summary.half").value(2))
                .andExpect(jsonPath("$.summary.full").value(1))
                .andExpect(jsonPath("$.summary.bases[0].pairs").value(3))
                .andExpect(jsonPath("$.summary.bases[0].pieces").value(12)));

        String afterPopup = placeHalf(1); // placed after the popup opened: must stay PLACED
        List<String> ids = JsonPath.read(preview, "$.orderIds");
        mvc.perform(postJson(
                        admin,
                        "/api/admin/menus/{date}/confirm-all",
                        "{\"orderIds\":[\"%s\"]}".formatted(String.join("\",\"", ids)),
                        day))
                .andExpect(jsonPath("$.confirmed").value(2));

        mvc.perform(getAs(admin, "/api/admin/orders?date={d}&status=CONFIRMED", day))
                .andExpect(jsonPath("$[*].order.id").value(org.hamcrest.Matchers.containsInAnyOrder(a, b)));
        mvc.perform(getAs(admin, "/api/admin/orders?date={d}&status=PLACED,LATE_PLACED", day))
                .andExpect(jsonPath("$[*].order.id").value(org.hamcrest.Matchers.containsInAnyOrder(late, afterPopup)));
    }

    @Test
    void theKitchenSummaryCountsConfirmedOrders() throws Exception {
        String a = placeHalf(2);
        String b = JsonPath.read(
                body(place(customer, draft(List.of(full(sabji, roti, dal, rice, 3)), List.of(extra(jamun, 4))))),
                "$.id");
        placeHalf(5); // not confirmed: not cooked
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", a)).andExpect(status().isOk());
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", b)).andExpect(status().isOk());

        mvc.perform(getAs(admin, "/api/admin/menus/{date}/kitchen-summary", day))
                .andExpect(jsonPath("$.orders").value(2))
                .andExpect(jsonPath("$.tiffins").value(5))
                .andExpect(jsonPath("$.full").value(3))
                .andExpect(jsonPath("$.dishes[0].pairs").value(5)) // sev tomato: 2 + 3
                .andExpect(jsonPath("$.bases[0].kind").value("BREAD"))
                .andExpect(jsonPath("$.bases[0].pieces").value(20)) // roti: one set per tiffin, 5 × 4
                .andExpect(jsonPath("$.bases[1].kind").value("RICE"))
                .andExpect(jsonPath("$.bases[1].pieces").isEmpty()) // rice is not counted in pieces
                .andExpect(jsonPath("$.extras[0].quantity").value(4));
    }

    @Test
    void unconfirmedOrdersExpireWhenTheMenuDayEnds() throws Exception {
        String placed = placeHalf(1);
        String confirmed = placeHalf(1);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", confirmed)).andExpect(status().isOk());

        testClock.set(day.plusDays(1).atStartOfDay(IST).toInstant().plusSeconds(60));
        mvc.perform(getAs(customer, "/api/orders/{id}", placed))
                .andExpect(jsonPath("$.status").value("EXPIRED"));
        mvc.perform(getAs(customer, "/api/orders/{id}", confirmed))
                .andExpect(jsonPath("$.status").value("CONFIRMED"));
        mvc.perform(getAs(admin, "/api/admin/orders/{id}", placed))
                .andExpect(jsonPath("$.history[*].newStatus").value(hasItem("EXPIRED")));
    }

    @Test
    void itemsInOrdersCanBeSwitchedOffButNotRemoved() throws Exception {
        placeHalf(1);
        String withoutSabji = """
                {"lateOrdersEnabled":true,"items":[
                  {"catalogueItemId":"%s","available":true},{"catalogueItemId":"%s","available":true},
                  {"catalogueItemId":"%s","available":true},{"catalogueItemId":"%s","available":true}]}""".formatted(dalId, rotiId, riceId, jamunId);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", withoutSabji, day))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ITEM_IN_USE"));
        mvc.perform(getAs(admin, "/api/admin/menus/{date}", day))
                .andExpect(jsonPath("$.items[0].inUse").value(true))
                .andExpect(jsonPath("$.items[0].held").value(1))
                .andExpect(jsonPath("$.heldTiffins").value(1))
                .andExpect(jsonPath("$.items[1].inUse").value(false));
        mvc.perform(getAs(admin, "/api/admin/orders?date={d}&menuItemId={i}", day, sabji))
                .andExpect(jsonPath("$", hasSize(1)));
        mvc.perform(getAs(admin, "/api/admin/orders?date={d}&menuItemId={i}", day, dal))
                .andExpect(jsonPath("$[*]").value(not(hasItem(org.hamcrest.Matchers.anything()))));
    }

    @Test
    void theDashboardWarnsAboutUnconfirmedOrdersFromTheDeadline() throws Exception {
        testClock.set(java.time.LocalDate.now(IST).atTime(9, 0).atZone(IST).toInstant());
        mvc.perform(getAs(admin, "/api/admin/dashboard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orders.pendingChanges").isNumber());
    }
}
