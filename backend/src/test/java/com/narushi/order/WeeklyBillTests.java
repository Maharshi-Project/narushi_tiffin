package com.narushi.order;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;

class WeeklyBillTests extends BillingTestSupport {

    @Test
    void aBillIsFinalisedOnlyAfterItsWeekWithEveryOrderDelivered() throws Exception {
        String billId = billIdOf(deliveredHalf());
        mvc.perform(postAs(admin, "/api/admin/bills/{id}/finalise", billId))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CANNOT_FINALISE"))
                .andExpect(jsonPath("$.detail").value(containsString("after the week ends")));

        // A confirmed order of the same week that nobody marked delivered blocks it.
        at("09:00");
        String waiting = placeHalf(1);
        confirm(waiting);
        sundayAfterTheWeek();
        mvc.perform(getAs(admin, "/api/admin/bills/{id}", billId))
                .andExpect(jsonPath("$.waitingOrders").value(1))
                .andExpect(jsonPath("$.finaliseBlock").value(containsString("1 order from this week")));
        mvc.perform(postAs(admin, "/api/admin/bills/{id}/finalise", billId))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CANNOT_FINALISE"));

        deliver(waiting);
        mvc.perform(postAs(admin, "/api/admin/bills/{id}/finalise", billId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bill.status").value("FINALISED"))
                .andExpect(jsonPath("$.bill.total").value(140.0))
                .andExpect(jsonPath("$.finaliseBlock").value("This bill is already finalised."));
        mvc.perform(postAs(admin, "/api/admin/bills/{id}/finalise", billId))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("BILL_FINALISED"));

        mvc.perform(getAs(customer, "/api/notifications"))
                .andExpect(jsonPath("$.items[0].type").value("BILL_FINALISED"))
                .andExpect(jsonPath("$.items[0].body").value(containsString("Please pay ₹140")))
                .andExpect(jsonPath("$.items[0].link").value("/my-bills/" + billId));
        mvc.perform(getAs(customer, "/api/bills"))
                .andExpect(jsonPath("$.overdue").value(140.0));
    }

    @Test
    void finaliseWeekFinalisesWhatItCanAndSaysWhyNotForTheRest() throws Exception {
        deliveredHalf();
        Session second = customer;
        customer = approvedCustomer(PINCODE);
        addressId = JsonPath.read(body(mvc.perform(getAs(customer, "/api/me/addresses"))), "$[0].id");
        deliveredHalf();
        at("09:00");
        confirm(placeHalf(1));
        sundayAfterTheWeek();

        mvc.perform(postJson(admin, "/api/admin/bills/finalise-week", "{\"weekStart\":\"%s\"}".formatted(day)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.finalised").value(1))
                .andExpect(jsonPath("$.skipped", hasSize(1)))
                .andExpect(jsonPath("$.skipped[0].reason").value(containsString("not delivered")));
        mvc.perform(getAs(second, "/api/bills"))
                .andExpect(jsonPath("$.bills[0].status").value("FINALISED"));
        mvc.perform(getAs(admin, "/api/admin/bills?week={d}", day))
                .andExpect(jsonPath("$.bills", hasSize(2)))
                .andExpect(jsonPath("$.total").value(140.0));
    }

    @Test
    void cancellingAnOrderOnAFinalisedBillCreditsItAndTheCreditCarriesForward() throws Exception {
        String order = deliveredHalf();
        String firstBill = billIdOf(order);
        sundayAfterTheWeek();
        mvc.perform(postAs(admin, "/api/admin/bills/{id}/finalise", firstBill)).andExpect(status().isOk());
        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "70")))
                .andExpect(status().isCreated());

        mvc.perform(postJson(admin, "/api/admin/orders/{id}/cancel", "{\"reason\":\"Food was cold\"}", order))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.order.billId").value(firstBill));
        mvc.perform(getAs(customer, "/api/bills/{id}", firstBill))
                .andExpect(jsonPath("$.bill.ordersTotal").value(70.0))
                .andExpect(jsonPath("$.bill.adjustmentsTotal").value(-70.0))
                .andExpect(jsonPath("$.bill.balance").value(-70.0))
                .andExpect(jsonPath("$.adjustments[0].kind").value("ORDER_CANCELLED"))
                .andExpect(jsonPath("$.orders[0].status").value("CANCELLED"));
        mvc.perform(getAs(customer, "/api/notifications"))
                .andExpect(jsonPath("$.items[*].body")
                        .value(org.hamcrest.Matchers.hasItem(containsString("₹70 is credited to bill"))));

        // Next week's bill takes the credit when it is finalised.
        useDay(day.plusWeeks(1));
        String secondBill = billIdOf(deliveredHalf());
        sundayAfterTheWeek();
        mvc.perform(postAs(admin, "/api/admin/bills/{id}/finalise", secondBill))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bill.total").value(0.0))
                .andExpect(jsonPath("$.bill.settlement").value("PAID"))
                .andExpect(jsonPath("$.adjustments[0].kind").value("CARRIED_FORWARD"))
                .andExpect(jsonPath("$.adjustments[0].amount").value(-70.0));
        mvc.perform(getAs(customer, "/api/bills/{id}", firstBill))
                .andExpect(jsonPath("$.bill.balance").value(0.0));
        mvc.perform(getAs(customer, "/api/bills"))
                .andExpect(jsonPath("$.owed").value(0.0))
                .andExpect(jsonPath("$.bills[0].id").value(secondBill));
    }

    @Test
    void adminAddsCreditsAndChargesWithAReason() throws Exception {
        String billId = billIdOf(deliveredHalf());
        mvc.perform(postJson(admin, "/api/admin/bills/{id}/adjustments", "{\"type\":\"CREDIT\",\"amount\":20}", billId))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.reason").value("Enter a reason the customer will see"));
        mvc.perform(postJson(
                        admin,
                        "/api/admin/bills/{id}/adjustments",
                        "{\"type\":\"CREDIT\",\"amount\":20,\"reason\":\"Late delivery\"}",
                        billId))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.bill.total").value(50.0));
        mvc.perform(postJson(
                        admin,
                        "/api/admin/bills/{id}/adjustments",
                        "{\"type\":\"CHARGE\",\"amount\":5.50,\"reason\":\"Extra chutney\"}",
                        billId))
                .andExpect(jsonPath("$.bill.total").value(55.5))
                .andExpect(jsonPath("$.adjustments", hasSize(2)));
    }

    @Test
    void customersSeeOnlyTheirOwnBills() throws Exception {
        String billId = billIdOf(deliveredHalf());
        Session other = approvedCustomer(PINCODE);
        mvc.perform(getAs(other, "/api/bills/{id}", billId)).andExpect(status().isNotFound());
        mvc.perform(getAs(other, "/api/bills")).andExpect(jsonPath("$.bills", hasSize(0)));
        mvc.perform(getAs(customer, "/api/admin/bills/{id}", billId)).andExpect(status().isForbidden());
        mvc.perform(getAs(admin, "/api/bills")).andExpect(status().isForbidden());
        mvc.perform(getAs(admin, "/api/admin/bills/{id}", billId))
                .andExpect(jsonPath("$.customer.mobile").value(customer.mobile()))
                .andExpect(jsonPath("$.bill.paid").value(0))
                .andExpect(jsonPath("$.payments", hasSize(0)))
                .andExpect(jsonPath("$.orders[0].orderNumber").value(org.hamcrest.Matchers.notNullValue()))
                .andExpect(jsonPath("$.bill.finalisedAt").value(nullValue()));
    }
}
