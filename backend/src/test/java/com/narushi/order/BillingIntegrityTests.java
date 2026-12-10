package com.narushi.order;

import static com.narushi.order.Concurrently.codes;
import static com.narushi.order.Concurrently.statuses;
import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.RequestBuilder;

/**
 * BUSINESS_RULES §10 and §11 under repetition and concurrency: no order on two bills, only delivered orders billed,
 * finalising once, credits carried forward once, payments never above what is owed and always oldest bill first.
 * A Half costs ₹70 (₹60 + ₹10 location charge).
 */
class BillingIntegrityTests extends BillingTestSupport {

    String bill(String billId) throws Exception {
        return body(mvc.perform(getAs(customer, "/api/bills/{id}", billId)).andExpect(status().isOk()));
    }

    BigDecimal number(String json, String path) {
        return new BigDecimal(JsonPath.read(json, path).toString());
    }

    BigDecimal owed() throws Exception {
        return number(body(mvc.perform(getAs(customer, "/api/bills"))), "$.owed");
    }

    String confirmedHalf() throws Exception {
        at("09:00");
        String id = placeHalf(1);
        confirm(id);
        return id;
    }

    void finalise(String billId) throws Exception {
        sundayAfterTheWeek();
        mvc.perform(postAs(admin, "/api/admin/bills/{id}/finalise", billId)).andExpect(status().isOk());
    }

    String credit(String amount) {
        return "{\"type\":\"CREDIT\",\"amount\":%s,\"reason\":\"Goodwill\"}".formatted(amount);
    }

    // --- No order on two bills, only delivered orders billed ------------------------------------------------------

    @Test
    void markingAnOrderDeliveredAgainNeverBillsItTwice() throws Exception {
        String id = deliveredHalf();
        String billId = billIdOf(id);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/deliver", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORDER_NOT_CONFIRMED"));
        mvc.perform(postJson(admin, "/api/admin/menus/{date}/deliver", "{\"orderIds\":[\"%s\"]}".formatted(id), day))
                .andExpect(jsonPath("$.delivered").value(0));

        String json = bill(billId);
        assertThat(JsonPath.<List<String>>read(json, "$.orders[*].orderId")).containsExactly(id);
        assertThat(number(json, "$.bill.total")).isEqualByComparingTo("70");
    }

    @Test
    void deliveringTheSameOrderFromManyPlacesAtOnceBillsItOnce() throws Exception {
        String id = confirmedHalf();
        at("13:00");
        List<MvcResult> results = Concurrently.perform(
                mvc,
                List.of(
                        postAs(admin, "/api/admin/orders/{id}/deliver", id),
                        postAs(admin, "/api/admin/orders/{id}/deliver", id),
                        postJson(
                                admin, "/api/admin/menus/{date}/deliver", "{\"orderIds\":[\"%s\"]}".formatted(id), day),
                        postJson(
                                admin,
                                "/api/admin/menus/{date}/deliver",
                                "{\"orderIds\":[\"%s\"]}".formatted(id),
                                day)));

        // Each call either delivered it, found it delivered already, or lost the race; it is delivered exactly once.
        int delivered = 0;
        for (MvcResult r : results) {
            String json = r.getResponse().getContentAsString();
            if (r.getResponse().getStatus() == 200) {
                delivered += json.contains("\"delivered\"") ? JsonPath.<Integer>read(json, "$.delivered") : 1;
            } else {
                assertThat(r.getResponse().getStatus()).isEqualTo(409);
            }
        }
        assertThat(delivered).isEqualTo(1);
        String json = bill(billIdOf(id));
        assertThat(JsonPath.<List<String>>read(json, "$.orders[*].orderId")).containsExactly(id);
        assertThat(number(json, "$.bill.total")).isEqualByComparingTo("70");
        List<String> history =
                JsonPath.read(body(mvc.perform(getAs(admin, "/api/admin/orders/{id}", id))), "$.history[*].newStatus");
        assertThat(history).containsOnlyOnce("DELIVERED");
    }

    @Test
    void ordersOfOneWeekDeliveredAtOnceShareOneBill() throws Exception {
        LocalDate wednesday = day;
        List<String> ids = new ArrayList<>(List.of(confirmedHalf(), confirmedHalf()));
        useDay(wednesday.plusDays(1));
        ids.add(confirmedHalf());
        ids.add(confirmedHalf());
        at("13:00"); // Thursday: both days can be delivered

        List<RequestBuilder> delivers = new ArrayList<>();
        for (String id : ids) {
            delivers.add(postAs(admin, "/api/admin/orders/{id}/deliver", id));
        }
        assertThat(statuses(Concurrently.perform(mvc, delivers))).containsOnly(200);

        mvc.perform(getAs(customer, "/api/bills"))
                .andExpect(jsonPath("$.bills", hasSize(1)))
                .andExpect(jsonPath("$.bills[0].total").value(280.0));
        assertThat(JsonPath.<List<String>>read(bill(billIdOf(ids.getFirst())), "$.orders[*].orderId"))
                .containsExactlyInAnyOrderElementsOf(ids);
    }

    @Test
    void onlyDeliveredOrdersAreBilled() throws Exception {
        String delivered = deliveredHalf();
        at("09:00");
        confirm(placeHalf(1)); // confirmed, never delivered
        placeHalf(1); // placed, never confirmed
        String rejected = placeHalf(1);
        mvc.perform(postJson(admin, "/api/admin/orders/{id}/reject", "{\"reason\":\"Full\"}", rejected))
                .andExpect(status().isOk());
        String cancelled = placeHalf(1);
        mvc.perform(postAs(customer, "/api/orders/{id}/cancel", cancelled)).andExpect(status().isOk());
        String cancelledAfterDelivery = deliveredHalf();
        mvc.perform(postJson(
                        admin, "/api/admin/orders/{id}/cancel", "{\"reason\":\"Spilled\"}", cancelledAfterDelivery))
                .andExpect(status().isOk());

        String json = bill(billIdOf(delivered));
        assertThat(JsonPath.<List<String>>read(json, "$.orders[*].orderId")).containsExactly(delivered);
        assertThat(number(json, "$.bill.total")).isEqualByComparingTo("70");
        mvc.perform(getAs(customer, "/api/bills")).andExpect(jsonPath("$.owed").value(70.0));
        mvc.perform(getAs(customer, "/api/orders/{id}", cancelledAfterDelivery))
                .andExpect(jsonPath("$.billId").isEmpty());
    }

    // --- Finalising once
    // ----------------------------------------------------------------------------------------------

    @Test
    void finalisingTheSameBillAtOnceFinalisesItOnceAndCarriesCreditOnce() throws Exception {
        // Week 1 ends with a ₹30 credit balance.
        String firstBill = billIdOf(deliveredHalf());
        finalise(firstBill);
        mvc.perform(postJson(admin, "/api/admin/bills/{id}/adjustments", credit("100"), firstBill))
                .andExpect(status().isCreated());
        useDay(day.plusWeeks(1));
        String secondBill = billIdOf(deliveredHalf());
        sundayAfterTheWeek();

        List<MvcResult> results = Concurrently.perform(
                mvc,
                List.of(
                        postAs(admin, "/api/admin/bills/{id}/finalise", secondBill),
                        postAs(admin, "/api/admin/bills/{id}/finalise", secondBill),
                        postJson(admin, "/api/admin/bills/finalise-week", "{\"weekStart\":\"%s\"}".formatted(day)),
                        postJson(admin, "/api/admin/bills/finalise-week", "{\"weekStart\":\"%s\"}".formatted(day))));
        int finalised = 0;
        for (MvcResult r : results) {
            String json = r.getResponse().getContentAsString();
            if (r.getResponse().getStatus() == 200) {
                finalised += json.contains("\"finalised\"") ? JsonPath.<Integer>read(json, "$.finalised") : 1;
            } else {
                assertThat(JsonPath.<String>read(json, "$.code")).isEqualTo("BILL_FINALISED");
            }
        }
        assertThat(finalised).isEqualTo(1);

        String second = bill(secondBill);
        assertThat(JsonPath.<List<String>>read(second, "$.adjustments[*].kind")).containsExactly("CARRIED_FORWARD");
        assertThat(number(second, "$.bill.total")).isEqualByComparingTo("40");
        assertThat(number(bill(firstBill), "$.bill.balance")).isEqualByComparingTo("0");
        List<String> types = JsonPath.read(body(mvc.perform(getAs(customer, "/api/notifications"))), "$.items[*].type");
        assertThat(types.stream().filter("BILL_FINALISED"::equals)).hasSize(2); // one per week

        // Finalising the week again finds nothing to do and carries nothing again.
        mvc.perform(postJson(admin, "/api/admin/bills/finalise-week", "{\"weekStart\":\"%s\"}".formatted(day)))
                .andExpect(jsonPath("$.finalised").value(0))
                .andExpect(jsonPath("$.skipped", hasSize(0)));
        assertThat(JsonPath.<List<String>>read(bill(secondBill), "$.adjustments[*].kind"))
                .hasSize(1);
    }

    // --- Adjustments and carry-forward ---------------------------------------------------------------------------

    @Test
    void aCreditBalanceIsShownNegativeAndCarriedIntoTheNextFinalisedBillOnly() throws Exception {
        String firstBill = billIdOf(deliveredHalf());
        finalise(firstBill);
        mvc.perform(postJson(admin, "/api/admin/bills/{id}/adjustments", credit("100"), firstBill))
                .andExpect(jsonPath("$.bill.total").value(-30.0))
                .andExpect(jsonPath("$.bill.balance").value(-30.0));
        assertThat(owed()).isEqualByComparingTo("-30");
        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "1")))
                .andExpect(jsonPath("$.code").value("NOTHING_OWED"));

        // An open bill does not take the credit; it is netted in what is owed until that bill is finalised.
        useDay(day.plusWeeks(1));
        String secondBill = billIdOf(deliveredHalf());
        assertThat(JsonPath.<List<String>>read(bill(secondBill), "$.adjustments"))
                .isEmpty();
        assertThat(owed()).isEqualByComparingTo("40");

        finalise(secondBill);
        String first = bill(firstBill);
        assertThat(JsonPath.<List<String>>read(first, "$.adjustments[*].kind"))
                .containsExactly("MANUAL", "CARRIED_FORWARD");
        assertThat(number(first, "$.bill.balance")).isEqualByComparingTo("0");
        assertThat(number(bill(secondBill), "$.bill.balance")).isEqualByComparingTo("40");

        // A third week carries nothing more: every earlier balance is zero or owed.
        useDay(day.plusWeeks(1));
        String thirdBill = billIdOf(deliveredHalf());
        finalise(thirdBill);
        assertThat(JsonPath.<List<String>>read(bill(thirdBill), "$.adjustments"))
                .isEmpty();
        assertThat(owed()).isEqualByComparingTo("110");
    }

    @Test
    void chargesOnAFinalisedBillAreOwedAndOverdue() throws Exception {
        String billId = billIdOf(deliveredHalf());
        finalise(billId);
        mvc.perform(postJson(
                        admin,
                        "/api/admin/bills/{id}/adjustments",
                        "{\"type\":\"CHARGE\",\"amount\":12.50,\"reason\":\"Extra roti\"}",
                        billId))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.bill.total").value(82.5));
        mvc.perform(getAs(customer, "/api/bills"))
                .andExpect(jsonPath("$.owed").value(82.5))
                .andExpect(jsonPath("$.overdue").value(82.5));
        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "82.50")))
                .andExpect(status().isCreated());
        mvc.perform(getAs(customer, "/api/bills"))
                .andExpect(jsonPath("$.owed").value(0.0))
                .andExpect(jsonPath("$.bills[0].settlement").value("PAID"));
    }

    @Test
    void customersCannotAdjustOrFinaliseBills() throws Exception {
        String billId = billIdOf(deliveredHalf());
        mvc.perform(postJson(customer, "/api/admin/bills/{id}/adjustments", credit("70"), billId))
                .andExpect(status().isForbidden());
        mvc.perform(postAs(customer, "/api/admin/bills/{id}/finalise", billId)).andExpect(status().isForbidden());
        mvc.perform(postJson(customer, "/api/admin/payments", paymentJson(customer, "70")))
                .andExpect(status().isForbidden());
        assertThat(owed()).isEqualByComparingTo("70");
    }

    // --- Payments --------------------------------------------------------------------------------------------------

    @Test
    void concurrentPartialPaymentsNeverExceedWhatIsOwed() throws Exception {
        deliveredHalf();
        String thirty = paymentJson(customer, "30");
        List<MvcResult> results = Concurrently.perform(
                mvc,
                List.of(
                        postJson(admin, "/api/admin/payments", thirty),
                        postJson(admin, "/api/admin/payments", thirty),
                        postJson(admin, "/api/admin/payments", thirty),
                        postJson(admin, "/api/admin/payments", thirty)));

        assertThat(statuses(results)).filteredOn(s -> s == 201).hasSize(2);
        assertThat(codes(results)).containsOnly("PAYMENT_EXCEEDS_OWED");
        assertThat(owed()).isEqualByComparingTo("10");
        mvc.perform(getAs(admin, "/api/admin/customers/{id}/account", userId(customer)))
                .andExpect(jsonPath("$.payments", hasSize(2)))
                .andExpect(jsonPath("$.bills[0].paid").value(60.0));
    }

    @Test
    void paymentsFillTheOldestBillsFirstAcrossWeeks() throws Exception {
        String first = billIdOf(deliveredHalf());
        finalise(first);
        useDay(day.plusWeeks(1));
        String second = billIdOf(deliveredHalf());
        finalise(second);
        useDay(day.plusWeeks(1));
        String third = billIdOf(deliveredHalf()); // still open: customers may pay before it is finalised

        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "100")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.allocations", hasSize(2)));
        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "80")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.allocations", hasSize(2)));

        assertThat(number(bill(first), "$.bill.paid")).isEqualByComparingTo("70");
        assertThat(number(bill(second), "$.bill.paid")).isEqualByComparingTo("70");
        assertThat(number(bill(third), "$.bill.paid")).isEqualByComparingTo("40");
        assertThat(JsonPath.<String>read(bill(third), "$.bill.settlement")).isEqualTo("PARTIALLY_PAID");
        mvc.perform(getAs(customer, "/api/bills"))
                .andExpect(jsonPath("$.owed").value(30.0))
                .andExpect(jsonPath("$.overdue").value(0));
        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "30.01")))
                .andExpect(jsonPath("$.code").value("PAYMENT_EXCEEDS_OWED"));
    }

    @Test
    void balancesReconcileWhenACreditAndAPaymentMeet() throws Exception {
        // Week 1: ₹70 billed, ₹100 credit → ₹30 in the customer's favour.
        String first = billIdOf(deliveredHalf());
        finalise(first);
        mvc.perform(postJson(admin, "/api/admin/bills/{id}/adjustments", credit("100"), first))
                .andExpect(status().isCreated());
        // Week 2 (open): ₹70. The customer owes the net ₹40 and pays it.
        useDay(day.plusWeeks(1));
        String second = billIdOf(deliveredHalf());
        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "40")))
                .andExpect(status().isCreated());
        assertThat(owed()).isEqualByComparingTo("0");

        // Finalising week 2 moves the credit over; every bill ends at zero and paid.
        finalise(second);
        for (String id : List.of(first, second)) {
            String json = bill(id);
            assertThat(number(json, "$.bill.balance")).as(id).isEqualByComparingTo("0");
            assertThat(JsonPath.<String>read(json, "$.bill.settlement")).isEqualTo("PAID");
        }
        mvc.perform(getAs(admin, "/api/admin/debtors"))
                .andExpect(jsonPath("$[?(@.customer.id == '%s')]".formatted(userId(customer)), hasSize(0)));
    }
}
