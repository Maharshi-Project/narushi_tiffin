package com.narushi.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;

/**
 * BUSINESS_RULES §2 and ARCHITECTURE §9: the public menu endpoints return published menu data only, never customer,
 * order, billing, admin or settings data, and no ids other than the menu item ids a cart needs.
 */
class PublicMenuExposureTests extends OrderTestSupport {

    /** Every key the public day menu may contain; {@code []} marks the elements of a list. */
    private static final Set<String> MENU_KEYS = Set.of(
            "date",
            "deadlineAt",
            "closingAt",
            "lateOrdersEnabled",
            "orderingState",
            "standardPrices",
            "standardPrices.half",
            "standardPrices.full",
            "confirmedByText",
            "soldOut",
            "dishes",
            "dishes[].id",
            "dishes[].kind",
            "dishes[].name",
            "dishes[].description",
            "dishes[].soldOut",
            "bases",
            "bases[].id",
            "bases[].kind",
            "bases[].name",
            "bases[].description",
            "bases[].setSize",
            "bases[].soldOut",
            "extras",
            "extras[].id",
            "extras[].name",
            "extras[].description",
            "extras[].price",
            "extras[].soldOut");

    private static final Set<String> UPCOMING_KEYS = Set.of("[]", "[].date", "[].orderingState", "[].soldOut");

    /** The key paths of a parsed JSON document, lists flattened to {@code []}. */
    private static Set<String> keys(Object node, String prefix, Set<String> into) {
        if (node instanceof Map<?, ?> map) {
            map.forEach((k, v) -> {
                String path = prefix.isEmpty() ? k.toString() : prefix + "." + k;
                into.add(path);
                keys(v, path, into);
            });
        } else if (node instanceof List<?> list) {
            for (Object element : list) {
                if (prefix.isEmpty()) {
                    into.add("[]");
                }
                keys(element, prefix + "[]", into);
            }
        }
        return into;
    }

    private static Set<String> keys(String json) {
        return keys(JsonPath.read(json, "$"), "", new TreeSet<>());
    }

    @Test
    void thePublicMenuHasExactlyTheDocumentedFieldsWhateverOrdersExist() throws Exception {
        // Limits and orders exist, so counts, limits, prices with the location charge and customers could leak.
        publishMenu(10, 6, 4, true);
        String orderNumber = JsonPath.read(
                body(place(customer, draft(List.of(full(sabji, roti, dal, rice, 2)), List.of(extra(jamun, 1))))
                        .andExpect(status().isCreated())),
                "$.orderNumber");

        String asGuest = body(publicMenu().andExpect(status().isOk()));
        assertThat(keys(asGuest)).isEqualTo(new TreeSet<>(MENU_KEYS));

        // The only ids are this menu's item ids, which the cart sends back; never catalogue ids.
        List<String> ids = JsonPath.read(asGuest, "$..id");
        assertThat(ids).containsExactlyInAnyOrder(sabji, dal, roti, rice, jamun);
        assertThat(asGuest)
                .doesNotContain(sabjiId, dalId, rotiId, riceId, jamunId)
                .doesNotContain(customer.mobile().substring(3), "Asha", PINCODE, "Shivajinagar", orderNumber)
                .doesNotContainIgnoringCase("limit")
                .doesNotContainIgnoringCase("held")
                .doesNotContainIgnoringCase("location");
        // Standard prices only: the ₹10 location charge is not in them.
        assertThat(JsonPath.<Double>read(asGuest, "$.standardPrices.half")).isEqualTo(60.0);

        // Logged-in callers get the very same public document, nothing personal added.
        assertThat(body(mvc.perform(getAs(customer, "/api/public/menus/{date}", day))))
                .isEqualTo(asGuest);
        assertThat(body(mvc.perform(getAs(admin, "/api/public/menus/{date}", day))))
                .isEqualTo(asGuest);
    }

    @Test
    void theUpcomingListHasOnlyDatesStatesAndSoldOut() throws Exception {
        String json = body(mvc.perform(get("/api/public/menus")).andExpect(status().isOk()));
        assertThat(JsonPath.<List<String>>read(json, "$[*].date")).contains(day.toString());
        assertThat(keys(json)).isEqualTo(new TreeSet<>(UPCOMING_KEYS));
    }

    @Test
    void draftMenusLookExactlyLikeMissingOnes() throws Exception {
        LocalDate draftDay = day.plusDays(30_000);
        LocalDate missingDay = draftDay.plusDays(1);
        String menu = """
                {"lateOrdersEnabled":true,"items":[
                  {"catalogueItemId":"%s","available":true},{"catalogueItemId":"%s","available":true}]}""".formatted(sabjiId, rotiId);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", menu, draftDay))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRAFT"));

        String draft = body(mvc.perform(get("/api/public/menus/{date}", draftDay))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("NOT_FOUND")));
        String missing =
                body(mvc.perform(get("/api/public/menus/{date}", missingDay)).andExpect(status().isNotFound()));
        assertThat(draft.replace(draftDay.toString(), "")).isEqualTo(missing.replace(missingDay.toString(), ""));
        assertThat(draft).doesNotContain(sabjiId, rotiId).doesNotContainIgnoringCase("draft");
        // Logged in makes no difference: drafts are admin-only through the admin API.
        mvc.perform(getAs(customer, "/api/public/menus/{date}", draftDay)).andExpect(status().isNotFound());
        mvc.perform(getAs(admin, "/api/public/menus/{date}", draftDay)).andExpect(status().isNotFound());

        // Publishing makes it public.
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/publish", draftDay)).andExpect(status().isOk());
        mvc.perform(get("/api/public/menus/{date}", draftDay)).andExpect(status().isOk());
    }
}
