package com.narushi.order;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultActions;

/**
 * One customer can never read or change another's orders, bills, addresses or notifications. The API answers 404
 * NOT_FOUND exactly as for an id that does not exist, so nobody learns that the record is there.
 */
class CustomerIsolationTests extends BillingTestSupport {

    Session other;
    String otherAddress;

    @BeforeEach
    void anotherApprovedCustomer() throws Exception {
        other = approvedCustomer(PINCODE);
        otherAddress = JsonPath.read(body(mvc.perform(getAs(other, "/api/me/addresses"))), "$[0].id");
    }

    /** Same answer as for a random id: 404 with the NOT_FOUND code. */
    private void notFound(ResultActions result) throws Exception {
        result.andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("NOT_FOUND"));
    }

    @Test
    void anotherCustomersOrderCannotBeReadEditedCancelledOrChanged() throws Exception {
        String placed = placeHalf(1);
        String confirmed = placeHalf(2);
        confirm(confirmed);
        String edit = draft(List.of(half(sabji, roti, 5)), List.of()).replace(addressId, otherAddress);

        for (String id : List.of(placed, confirmed, UUID.randomUUID().toString())) {
            notFound(mvc.perform(getAs(other, "/api/orders/{id}", id)));
            notFound(mvc.perform(putJson(other, "/api/orders/{id}", edit, id)));
            notFound(mvc.perform(postAs(other, "/api/orders/{id}/cancel", id)));
            notFound(mvc.perform(postJson(other, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", id)));
            notFound(mvc.perform(postJson(
                    other,
                    "/api/orders/{id}/change-requests",
                    "{\"kind\":\"EDIT\",\"proposed\":%s}".formatted(edit),
                    id)));
        }
        mvc.perform(getAs(other, "/api/orders")).andExpect(jsonPath("$", hasSize(0)));

        // Nothing changed for the owner.
        mvc.perform(getAs(customer, "/api/orders/{id}", placed))
                .andExpect(jsonPath("$.status").value("PLACED"))
                .andExpect(jsonPath("$.tiffins[0].quantity").value(1));
        mvc.perform(getAs(customer, "/api/orders/{id}", confirmed))
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.changeRequest").doesNotExist());
    }

    @Test
    void anOrderCannotBeSentToSomeoneElsesAddress() throws Exception {
        String id = placeHalf(1);
        String toOthersAddress = draft(List.of(half(sabji, roti, 1)), List.of()).replace(addressId, otherAddress);

        place(customer, toOthersAddress)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.addressId").value("Choose one of your delivery addresses"));
        mvc.perform(putJson(customer, "/api/orders/{id}", toOthersAddress, id))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.addressId").exists());
        confirm(id);
        mvc.perform(postJson(
                        customer,
                        "/api/orders/{id}/change-requests",
                        "{\"kind\":\"EDIT\",\"proposed\":%s}".formatted(toOthersAddress),
                        id))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.addressId").exists());
        mvc.perform(getAs(customer, "/api/orders/{id}", id))
                .andExpect(jsonPath("$.address.houseNumber").value("B-402"))
                .andExpect(jsonPath("$.changeRequest").doesNotExist());
    }

    @Test
    void anotherCustomersBillCannotBeRead() throws Exception {
        String billId = billIdOf(deliveredHalf());
        notFound(mvc.perform(getAs(other, "/api/bills/{id}", billId)));
        notFound(mvc.perform(getAs(other, "/api/bills/{id}", UUID.randomUUID())));
        mvc.perform(getAs(other, "/api/bills"))
                .andExpect(jsonPath("$.bills", hasSize(0)))
                .andExpect(jsonPath("$.owed").value(0));
        mvc.perform(getAs(customer, "/api/bills/{id}", billId)).andExpect(status().isOk());
    }

    @Test
    void anotherCustomersAddressCannotBeChangedMadeDefaultOrRemoved() throws Exception {
        String change = """
                {"houseNumber":"X","buildingOrSociety":"Y","locality":"Z","cityArea":"W","pincode":"%s"}""".formatted(PINCODE);
        notFound(mvc.perform(putJson(other, "/api/me/addresses/{id}", change, addressId)));
        notFound(mvc.perform(postAs(other, "/api/me/addresses/{id}/default", addressId)));
        notFound(mvc.perform(delete("/api/me/addresses/{id}", addressId)
                .cookie(other.cookies())
                .with(csrf())));
        mvc.perform(getAs(other, "/api/me/addresses"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(otherAddress));
        mvc.perform(getAs(customer, "/api/me/addresses"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(addressId))
                .andExpect(jsonPath("$[0].houseNumber").value("B-402"))
                .andExpect(jsonPath("$[0].isDefault").value(true));
    }

    @Test
    void anotherCustomersNotificationCannotBeMarkedReadOrSeen() throws Exception {
        String id = placeHalf(1);
        confirm(id);
        String notificationId =
                JsonPath.read(body(mvc.perform(getAs(customer, "/api/notifications"))), "$.items[0].id");

        notFound(mvc.perform(postAs(other, "/api/notifications/{id}/read", notificationId)));
        mvc.perform(postAs(other, "/api/notifications/read-all")).andExpect(status().isNoContent());
        mvc.perform(getAs(other, "/api/notifications"))
                .andExpect(jsonPath("$.items[?(@.id == '%s')]".formatted(notificationId), hasSize(0)));
        mvc.perform(getAs(customer, "/api/notifications"))
                .andExpect(jsonPath("$.unread").value(1))
                .andExpect(jsonPath("$.items[0].readAt").isEmpty());
    }

    @Test
    void oneCustomersPaymentsNeverShowOnAnothersAccount() throws Exception {
        deliveredHalf();
        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "30")))
                .andExpect(status().isCreated());
        mvc.perform(getAs(other, "/api/bills"))
                .andExpect(jsonPath("$.bills", hasSize(0)))
                .andExpect(jsonPath("$.owed").value(0));
        mvc.perform(getAs(customer, "/api/bills")).andExpect(jsonPath("$.owed").value(40.0));
    }
}
