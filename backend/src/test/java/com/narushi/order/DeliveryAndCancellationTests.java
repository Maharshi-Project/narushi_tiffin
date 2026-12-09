package com.narushi.order;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;

class DeliveryAndCancellationTests extends BillingTestSupport {

    @Test
    void deliveredOrdersJoinTheCustomersWeeklyBill() throws Exception {
        String first = deliveredHalf();
        String second = deliveredHalf();
        String billId = billIdOf(first);
        org.assertj.core.api.Assertions.assertThat(billIdOf(second)).isEqualTo(billId);

        mvc.perform(getAs(customer, "/api/bills"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bills", hasSize(1)))
                .andExpect(jsonPath("$.bills[0].billNumber")
                        .value(org.hamcrest.Matchers.matchesPattern("W\\d{2}-\\d{4}-C\\d{4,}")))
                .andExpect(jsonPath("$.bills[0].status").value("OPEN"))
                .andExpect(jsonPath("$.bills[0].total").value(140.0))
                .andExpect(jsonPath("$.bills[0].settlement").value("UNPAID"))
                .andExpect(jsonPath("$.owed").value(140.0))
                .andExpect(jsonPath("$.overdue").value(0));
        mvc.perform(getAs(customer, "/api/bills/{id}", billId))
                .andExpect(jsonPath("$.orders", hasSize(2)))
                .andExpect(jsonPath("$.orders[0].half").value(1))
                .andExpect(jsonPath("$.customer").value(nullValue()));
        mvc.perform(getAs(customer, "/api/orders/{id}", first))
                .andExpect(jsonPath("$.status").value("DELIVERED"))
                .andExpect(jsonPath("$.deliveredAt").value(notNullValue()));
    }

    @Test
    void onlyConfirmedOrdersFromTheirDayOnCanBeDelivered() throws Exception {
        String id = placeHalf(1);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/deliver", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORDER_NOT_CONFIRMED"));
        confirm(id);
        testClock.set(day.minusDays(1).atTime(18, 0).atZone(IST).toInstant());
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/deliver", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DELIVERY_TOO_EARLY"));
        at("13:00");
        deliver(id);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/deliver", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("This order is already marked delivered."));
    }

    @Test
    void deliverManyMarksOnlyTheListedConfirmedOrders() throws Exception {
        String a = placeHalf(1);
        String b = placeHalf(1);
        String c = placeHalf(1);
        confirm(a);
        confirm(b);
        at("13:00");
        mvc.perform(postJson(
                        admin,
                        "/api/admin/menus/{date}/deliver",
                        "{\"orderIds\":[\"%s\",\"%s\",\"%s\"]}".formatted(a, b, c),
                        day))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.delivered").value(2));
        mvc.perform(getAs(customer, "/api/orders/{id}", c))
                .andExpect(jsonPath("$.status").value("PLACED"));
        mvc.perform(getAs(customer, "/api/bills"))
                .andExpect(jsonPath("$.bills[0].total").value(140.0));
    }

    @Test
    void adminCancelsWithAReasonAndAnOpenBillDropsTheOrder() throws Exception {
        String id = deliveredHalf();
        mvc.perform(postJson(admin, "/api/admin/orders/{id}/cancel", "{\"reason\":\" \"}", id))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.reason").value("Enter a reason the customer will see"));
        mvc.perform(postJson(admin, "/api/admin/orders/{id}/cancel", "{\"reason\":\"Returned unopened\"}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.order.status").value("CANCELLED"))
                .andExpect(jsonPath("$.order.billId").value(nullValue()))
                .andExpect(jsonPath("$.order.cancelReason").value("Returned unopened"));
        // The bill held only this order, so it is gone.
        mvc.perform(getAs(customer, "/api/bills")).andExpect(jsonPath("$.bills", hasSize(0)));
        mvc.perform(getAs(customer, "/api/notifications"))
                .andExpect(jsonPath("$.items[0].type").value("ORDER_CANCELLED"))
                .andExpect(jsonPath("$.items[0].body").value(containsString("Reason: Returned unopened")));
        mvc.perform(postJson(admin, "/api/admin/orders/{id}/cancel", "{\"reason\":\"Again\"}", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORDER_NOT_CANCELLABLE"));
    }

    @Test
    void adminCancellingAConfirmedOrderFreesItsShareAndClosesAPendingRequest() throws Exception {
        String id = placeHalf(1);
        confirm(id);
        mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", id))
                .andExpect(status().isCreated());
        mvc.perform(postJson(admin, "/api/admin/orders/{id}/cancel", "{\"reason\":\"Kitchen closed\"}", id))
                .andExpect(status().isOk());
        mvc.perform(getAs(admin, "/api/admin/change-requests"))
                .andExpect(jsonPath("$[?(@.order.order.id == '%s')]".formatted(id), hasSize(0)));
        mvc.perform(getAs(customer, "/api/orders/{id}", id))
                .andExpect(jsonPath("$.changeRequest.status").value("LAPSED"));
    }

    @Test
    void theDashboardWarnsAboutConfirmedOrdersNobodyDelivered() throws Exception {
        String id = placeHalf(1);
        confirm(id);
        testClock.set(day.plusDays(1).atTime(9, 0).atZone(IST).toInstant());
        mvc.perform(getAs(admin, "/api/admin/dashboard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.undelivered[?(@.date == '%s')].orders".formatted(day))
                        .value(org.hamcrest.Matchers.hasItem(1)));
    }

    @Test
    void customersCannotDeliverOrCancelAsAdmin() throws Exception {
        String id = placeHalf(1);
        mvc.perform(postAs(customer, "/api/admin/orders/{id}/deliver", id)).andExpect(status().isForbidden());
        mvc.perform(postJson(customer, "/api/admin/orders/{id}/cancel", "{\"reason\":\"x\"}", id))
                .andExpect(status().isForbidden());
    }
}
