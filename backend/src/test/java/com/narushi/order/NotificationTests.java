package com.narushi.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.narushi.common.Texts;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** BUSINESS_RULES §12: admin notifications, per-notification read and read-all for customers and admins. */
class NotificationTests extends OrderTestSupport {

    private static final List<String> ADMIN_TYPES = List.of(
            "CUSTOMER_SIGNED_UP",
            "ORDER_PLACED",
            "LATE_ORDER_PLACED",
            "ORDER_CANCELLED_BY_CUSTOMER",
            "CHANGE_REQUESTED");

    Session admin2;

    @BeforeEach
    void aSecondAdmin() throws Exception {
        admin2 = createAdminAndLogin();
    }

    /** The user's notifications of a type whose title or body contains the text. */
    List<Map<String, Object>> inbox(Session who, String type, String containing) throws Exception {
        String json = body(mvc.perform(getAs(who, "/api/notifications")).andExpect(status().isOk()));
        List<Map<String, Object>> items = JsonPath.read(json, "$.items[?(@.type == '%s')]".formatted(type));
        return items.stream()
                .filter(n ->
                        ((String) n.get("title")).contains(containing) || ((String) n.get("body")).contains(containing))
                .toList();
    }

    /** Each admin got exactly one such notification; the customer got none of the admin kinds. */
    Map<String, Object> eachAdminGotOne(String type, String containing) throws Exception {
        List<Map<String, Object>> first = inbox(admin, type, containing);
        List<Map<String, Object>> second = inbox(admin2, type, containing);
        assertThat(first).hasSize(1);
        assertThat(second).hasSize(1);
        assertThat(second.getFirst().get("id")).isNotEqualTo(first.getFirst().get("id"));
        assertThat(second.getFirst().get("title")).isEqualTo(first.getFirst().get("title"));
        List<String> customerTypes =
                JsonPath.read(body(mvc.perform(getAs(customer, "/api/notifications"))), "$.items[*].type");
        assertThat(customerTypes).doesNotContainAnyElementsOf(ADMIN_TYPES);
        return first.getFirst();
    }

    String placeHalfNumber(int quantity) throws Exception {
        return JsonPath.read(
                body(place(customer, draft(List.of(half(sabji, roti, quantity)), List.of()))
                        .andExpect(status().isCreated())),
                "$.orderNumber");
    }

    @Test
    void adminsHearAboutASignup() throws Exception {
        Session newcomer = signupCustomer();
        String code = JsonPath.read(body(mvc.perform(getAs(newcomer, "/api/me"))), "$.customer.customerCode");

        Map<String, Object> n = eachAdminGotOne("CUSTOMER_SIGNED_UP", "(" + code + ")");
        assertThat(n.get("title")).isEqualTo("New signup");
        assertThat(n.get("body")).isEqualTo("Asha Patel (" + code + ") is waiting for approval.");
        assertThat(n.get("link")).isEqualTo("/admin/customers");
        assertThat(n.get("readAt")).isNull();
        List<String> newcomerTypes =
                JsonPath.read(body(mvc.perform(getAs(newcomer, "/api/notifications"))), "$.items[*].type");
        assertThat(newcomerTypes).isEmpty();
    }

    @Test
    void adminsHearAboutANewOrder() throws Exception {
        String number = placeHalfNumber(2);

        Map<String, Object> n = eachAdminGotOne("ORDER_PLACED", number);
        assertThat(n.get("title")).isEqualTo("New order " + number);
        assertThat(n.get("body")).isEqualTo("Asha Patel: 2 tiffins for " + Texts.day(day) + ".");
        assertThat(n.get("link")).isEqualTo("/admin/orders?date=" + day);
    }

    @Test
    void adminsHearAboutALateOrder() throws Exception {
        at("10:45");
        String number = placeHalfNumber(1);

        Map<String, Object> n = eachAdminGotOne("LATE_ORDER_PLACED", number);
        assertThat(n.get("title")).isEqualTo("Late order " + number);
        assertThat(n.get("body"))
                .isEqualTo("Asha Patel ordered after the deadline for " + Texts.day(day) + ". Confirm or reject it.");
        assertThat(n.get("link")).isEqualTo("/admin/orders?date=" + day);
        assertThat(inbox(admin, "ORDER_PLACED", number)).isEmpty();
    }

    @Test
    void adminsHearWhenACustomerCancelsButNotWhenAnAdminDoes() throws Exception {
        String id = placeHalf(1);
        String number = JsonPath.read(
                body(mvc.perform(postAs(customer, "/api/orders/{id}/cancel", id))
                        .andExpect(status().isOk())),
                "$.orderNumber");

        Map<String, Object> n = eachAdminGotOne("ORDER_CANCELLED_BY_CUSTOMER", number);
        assertThat(n.get("title")).isEqualTo("Order " + number + " cancelled");
        assertThat(n.get("body")).isEqualTo("Asha Patel cancelled their order for " + Texts.day(day) + ".");
        assertThat(n.get("link")).isEqualTo("/admin/orders?date=" + day + "&show=CLOSED");

        String rejectedId = placeHalf(1);
        String rejected =
                JsonPath.read(body(mvc.perform(getAs(customer, "/api/orders/{id}", rejectedId))), "$.orderNumber");
        mvc.perform(postJson(admin, "/api/admin/orders/{id}/reject", "{\"reason\":\"No delivery\"}", rejectedId))
                .andExpect(status().isOk());
        assertThat(inbox(admin2, "ORDER_CANCELLED_BY_CUSTOMER", rejected)).isEmpty();
        assertThat(inbox(admin2, "ORDER_PLACED", rejected)).hasSize(1);
    }

    @Test
    void adminsHearAboutAChangeRequest() throws Exception {
        String id = placeHalf(1);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", id)).andExpect(status().isOk());
        String number = JsonPath.read(
                body(mvc.perform(postJson(customer, "/api/orders/{id}/change-requests", "{\"kind\":\"CANCEL\"}", id))
                        .andExpect(status().isCreated())),
                "$.orderNumber");

        Map<String, Object> n = eachAdminGotOne("CHANGE_REQUESTED", number);
        assertThat(n.get("title")).isEqualTo("Change request for " + number);
        assertThat(n.get("body")).isEqualTo("Asha Patel asked to cancel their order for " + Texts.day(day) + ".");
        assertThat(n.get("link")).isEqualTo("/admin/change-requests");
        // The customer still gets their own notification for the confirmation.
        List<String> customerTypes =
                JsonPath.read(body(mvc.perform(getAs(customer, "/api/notifications"))), "$.items[*].type");
        assertThat(customerTypes).contains("ORDER_CONFIRMED");
    }

    @Test
    void readingOneNotificationMarksOnlyThatOne() throws Exception {
        String first = placeHalfNumber(1);
        String second = placeHalfNumber(1);
        long unread =
                ((Number) JsonPath.read(body(mvc.perform(getAs(admin, "/api/notifications"))), "$.unread")).longValue();
        String firstId = (String) inbox(admin, "ORDER_PLACED", first).getFirst().get("id");

        mvc.perform(postAs(admin, "/api/notifications/{id}/read", firstId)).andExpect(status().isNoContent());
        mvc.perform(getAs(admin, "/api/notifications"))
                .andExpect(jsonPath("$.unread").value(unread - 1));
        assertThat(inbox(admin, "ORDER_PLACED", first).getFirst().get("readAt")).isNotNull();
        assertThat(inbox(admin, "ORDER_PLACED", second).getFirst().get("readAt"))
                .isNull();
        assertThat(inbox(admin2, "ORDER_PLACED", first).getFirst().get("readAt"))
                .isNull();

        // Reading it again changes nothing.
        mvc.perform(postAs(admin, "/api/notifications/{id}/read", firstId)).andExpect(status().isNoContent());
        mvc.perform(getAs(admin, "/api/notifications"))
                .andExpect(jsonPath("$.unread").value(unread - 1));
    }

    @Test
    void someoneElsesOrAMissingNotificationIsNotFound() throws Exception {
        String number = placeHalfNumber(1);
        String adminsId =
                (String) inbox(admin, "ORDER_PLACED", number).getFirst().get("id");

        mvc.perform(postAs(admin2, "/api/notifications/{id}/read", adminsId))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND"));
        mvc.perform(postAs(customer, "/api/notifications/{id}/read", adminsId)).andExpect(status().isNotFound());
        mvc.perform(postAs(admin, "/api/notifications/{id}/read", UUID.randomUUID()))
                .andExpect(status().isNotFound());
        assertThat(inbox(admin, "ORDER_PLACED", number).getFirst().get("readAt"))
                .isNull();
    }

    @Test
    void notificationsNeedALogin() throws Exception {
        mvc.perform(post("/api/notifications/{id}/read", UUID.randomUUID()).with(csrf()))
                .andExpect(status().isUnauthorized());
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/notifications"))
                .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/notifications/read-all").with(csrf())).andExpect(status().isUnauthorized());
    }

    @Test
    void customersStillGetTheirsAndReadAllWorksForBothRoles() throws Exception {
        String id = placeHalf(1);
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", id)).andExpect(status().isOk());

        mvc.perform(getAs(customer, "/api/notifications"))
                .andExpect(jsonPath("$.unread").value(1))
                .andExpect(jsonPath("$.items[0].type").value("ORDER_CONFIRMED"))
                .andExpect(jsonPath("$.items[0].link").value("/orders/" + id));

        for (Session who : List.of(customer, admin, admin2)) {
            mvc.perform(getAs(who, "/api/notifications"))
                    .andExpect(jsonPath("$.unread").value(org.hamcrest.Matchers.greaterThan(0)));
            mvc.perform(postAs(who, "/api/notifications/read-all")).andExpect(status().isNoContent());
            mvc.perform(getAs(who, "/api/notifications"))
                    .andExpect(jsonPath("$.unread").value(0));
        }
    }
}
