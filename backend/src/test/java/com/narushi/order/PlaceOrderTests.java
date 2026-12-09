package com.narushi.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.matchesPattern;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PlaceOrderTests extends OrderTestSupport {

    @Test
    void theServerPricesTheOrderWithTheLocationChargeAndKeepsSnapshots() throws Exception {
        String order = draft(
                List.of(full(sabji, roti, dal, rice, 2), half(sabji, roti, 1), half(sabji, roti, 1)),
                List.of(extra(jamun, 2)));
        String number = day.format(DateTimeFormatter.ofPattern("ddMMyy"));

        place(customer, order)
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PLACED"))
                .andExpect(jsonPath("$.orderNumber").value(matchesPattern(number + "-\\d{3}")))
                .andExpect(jsonPath("$.deliveryAreaName").value("Shivajinagar"))
                .andExpect(jsonPath("$.locationCharge").value(10.0))
                // Full ₹80 + ₹10 = ₹90 ×2; Half ₹60 + ₹10 = ₹70 ×2 (identical lines grouped); jamun ₹15 ×2.
                .andExpect(jsonPath("$.tiffins", hasSize(2)))
                .andExpect(jsonPath("$.tiffins[0].size").value("FULL"))
                .andExpect(jsonPath("$.tiffins[0].unitPrice").value(90.0))
                .andExpect(jsonPath("$.tiffins[1].quantity").value(2))
                .andExpect(jsonPath("$.tiffins[1].unitPrice").value(70.0))
                .andExpect(jsonPath("$.tiffins[0].pairs[0].baseSetSize").value(4))
                .andExpect(jsonPath("$.extras[0].lineTotal").value(30.0))
                .andExpect(jsonPath("$.total").value(2 * 90 + 2 * 70 + 30.0))
                .andExpect(jsonPath("$.address.pincode").value(PINCODE))
                .andExpect(jsonPath("$.canEdit").value(true))
                .andExpect(jsonPath("$.canCancel").value(true));
    }

    @Test
    void sendingTheSameCheckoutTwiceCreatesOneOrder() throws Exception {
        String json = placeJson(draft(List.of(half(sabji, roti, 1)), List.of()), UUID.randomUUID());
        String first = body(mvc.perform(postJson(customer, "/api/orders", json)).andExpect(status().isCreated()));
        String second =
                body(mvc.perform(postJson(customer, "/api/orders", json)).andExpect(status().isCreated()));
        assertThat(com.jayway.jsonpath.JsonPath.<String>read(second, "$.id"))
                .isEqualTo(com.jayway.jsonpath.JsonPath.read(first, "$.id"));
        mvc.perform(getAs(customer, "/api/orders")).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void aPairIsOneDishAndOneBaseFromThisMenu() throws Exception {
        String threePairs =
                "{\"pairs\":[{\"dishId\":\"%s\",\"baseId\":\"%s\"},{\"dishId\":\"%s\",\"baseId\":\"%s\"},{\"dishId\":\"%s\",\"baseId\":\"%s\"}],\"quantity\":1}"
                        .formatted(sabji, roti, dal, rice, sabji, rice);
        place(customer, draft(List.of(threePairs), List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$['fields']['order.tiffins[0].pairs']").value("A tiffin has one or two pairs"));
        place(customer, draft(List.of(half(roti, rice, 1)), List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$['fields']['tiffins[0].pairs[0].dishId']")
                        .value("Choose a dish from this day's menu"));
        place(customer, draft(List.of(half(sabji, dal, 1)), List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$['fields']['tiffins[0].pairs[0].baseId']")
                        .value("Choose a base from this day's menu"));
        place(customer, draft(List.of(), List.of(extra(jamun, 1))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$['fields']['order.tiffins']").value("Add at least one tiffin"));
    }

    @Test
    void itemsSwitchedOffForTheDayCannotBeOrdered() throws Exception {
        String menu = """
                {"lateOrdersEnabled":true,"items":[
                  {"catalogueItemId":"%s","available":false},{"catalogueItemId":"%s","available":true},
                  {"catalogueItemId":"%s","available":true},{"catalogueItemId":"%s","available":true},
                  {"catalogueItemId":"%s","available":true}]}""".formatted(sabjiId, dalId, rotiId, riceId, jamunId);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", menu, day)).andExpect(status().isOk());
        place(customer, draft(List.of(half(sabji, roti, 1)), List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$['fields']['tiffins[0].pairs[0].dishId']")
                        .value(org.hamcrest.Matchers.endsWith("is not available today")));
    }

    @Test
    void onlyApprovedCustomersWithAServedPincodeCanOrder() throws Exception {
        Session pending = signupCustomer(PINCODE);
        place(pending, draft(List.of(half(sabji, roti, 1)), List.of()))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_NOT_APPROVED"));

        Session elsewhere = approvedCustomer("999999");
        String elsewhereAddress =
                com.jayway.jsonpath.JsonPath.read(body(mvc.perform(getAs(elsewhere, "/api/me/addresses"))), "$[0].id");
        String order = draft(List.of(half(sabji, roti, 1)), List.of()).replace(addressId, elsewhereAddress);
        place(elsewhere, order)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PINCODE_NOT_SERVED"));

        // Someone else's address is refused like an unknown one.
        place(elsewhere, draft(List.of(half(sabji, roti, 1)), List.of()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.addressId").exists());

        place(admin, draft(List.of(half(sabji, roti, 1)), List.of())).andExpect(status().isForbidden());
    }

    @Test
    void theDeadlineDecidesPlacedOrLatePlacedAndClosingTimeStopsOrders() throws Exception {
        at("10:29");
        place(customer, draft(List.of(half(sabji, roti, 1)), List.of()))
                .andExpect(jsonPath("$.status").value("PLACED"));
        at("10:30");
        place(customer, draft(List.of(half(sabji, roti, 1)), List.of()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("LATE_PLACED"))
                .andExpect(jsonPath("$.canEdit").value(false));
        at("12:00");
        place(customer, draft(List.of(half(sabji, roti, 1)), List.of()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ORDERING_CLOSED"));

        at("09:00");
        publishMenu(null, null, null, false);
        at("11:00");
        place(customer, draft(List.of(half(sabji, roti, 1)), List.of()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LATE_ORDERS_OFF"));
    }

    @Test
    void draftMenusTakeNoOrders() throws Exception {
        day = day.plusDays(5000);
        at("09:00");
        place(customer, draft(List.of(half(sabji, roti, 1)), List.of())).andExpect(status().isNotFound());
    }
}
