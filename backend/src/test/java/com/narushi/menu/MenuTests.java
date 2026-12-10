package com.narushi.menu;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.narushi.IntegrationTest;
import com.narushi.common.BusinessClock;
import java.time.LocalDate;
import java.util.concurrent.atomic.AtomicInteger;
import org.hamcrest.Matchers;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class MenuTests extends IntegrationTest {

    /** Menus are unique per date and the database is shared, so each test plans its own far-future day. */
    private static final AtomicInteger NEXT_DAY = new AtomicInteger(200);

    @Autowired
    BusinessClock clock;

    Session admin;
    String sabji;
    String dal;
    String roti;
    String rice;
    String extra;

    @BeforeEach
    void catalogue() throws Exception {
        admin = createAdminAndLogin();
        sabji = item("{\"kind\":\"SABJI\",\"name\":\"%s\"}".formatted(unique("Sev Tomato")));
        dal = item("{\"kind\":\"DAL\",\"name\":\"%s\"}".formatted(unique("Mug Dal")));
        roti = item("{\"kind\":\"BREAD\",\"name\":\"%s\",\"setSize\":4}".formatted(unique("Roti")));
        rice = item("{\"kind\":\"RICE\",\"name\":\"%s\"}".formatted(unique("Rice")));
        extra = item("{\"kind\":\"EXTRA\",\"name\":\"%s\",\"price\":15}".formatted(unique("Gulab Jamun")));
    }

    private String item(String json) throws Exception {
        String body = mvc.perform(postJson(admin, "/api/admin/catalogue", json))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        return JsonPath.read(body, "$.id");
    }

    private static LocalDate futureDay(BusinessClock clock) {
        return clock.today().plusDays(NEXT_DAY.getAndIncrement());
    }

    private String fullMenu() {
        return """
                {"lateOrdersEnabled":true,"tiffinLimit":60,"items":[
                  {"catalogueItemId":"%s","itemLimit":40,"available":true},
                  {"catalogueItemId":"%s","available":true},
                  {"catalogueItemId":"%s","available":true},
                  {"catalogueItemId":"%s","available":true},
                  {"catalogueItemId":"%s","itemLimit":20,"available":true}]}""".formatted(sabji, dal, roti, rice, extra);
    }

    @Test
    void aNewMenuStartsAsADraftWithTheDefaultTimes() throws Exception {
        LocalDate date = futureDay(clock);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", fullMenu(), date))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.deadlineTime").value("10:30"))
                .andExpect(jsonPath("$.closingTime").value("12:00"))
                .andExpect(jsonPath("$.deadlineAt").value(date + "T05:00:00Z"))
                .andExpect(jsonPath("$.orderingState").value("OPEN"))
                .andExpect(jsonPath("$.items.length()").value(5))
                .andExpect(jsonPath("$.items[0].catalogueItemId").value(sabji))
                .andExpect(jsonPath("$.items[0].itemLimit").value(40))
                .andExpect(jsonPath("$.items[2].setSize").value(4));

        // Guests cannot see a draft.
        mvc.perform(get("/api/public/menus/{date}", date)).andExpect(status().isNotFound());
    }

    @Test
    void savingAgainUpdatesItemsAndKeepsTimesThatWereLeftOut() throws Exception {
        LocalDate date = futureDay(clock);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", fullMenu(), date)).andExpect(status().isOk());

        mvc.perform(putJson(admin, "/api/admin/menus/{date}", """
                        {"deadlineTime":"09:45","lateOrdersEnabled":false,"items":[
                          {"catalogueItemId":"%s","available":false},
                          {"catalogueItemId":"%s","available":true}]}""".formatted(dal, rice), date))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deadlineTime").value("09:45"))
                .andExpect(jsonPath("$.closingTime").value("12:00"))
                .andExpect(jsonPath("$.lateOrdersEnabled").value(false))
                .andExpect(jsonPath("$.tiffinLimit").isEmpty())
                .andExpect(jsonPath("$.items[*].catalogueItemId").value(Matchers.contains(dal, rice)))
                .andExpect(jsonPath("$.items[0].available").value(false));
    }

    @Test
    void menuRulesAreChecked() throws Exception {
        LocalDate date = futureDay(clock);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", """
                        {"deadlineTime":"12:30","closingTime":"12:00","lateOrdersEnabled":true,"items":[]}""", date))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.deadlineTime").exists());
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", """
                        {"lateOrdersEnabled":true,"items":[{"catalogueItemId":"%s","itemLimit":5,"available":true}]}""".formatted(roti), date))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$['fields']['items[0].itemLimit']")
                        .value("Limits apply to dishes and extras, not breads or rice"));
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", """
                        {"lateOrdersEnabled":true,"items":[
                          {"catalogueItemId":"%s","available":true},{"catalogueItemId":"%s","available":true}]}""".formatted(dal, dal), date))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.items").exists());
        mvc.perform(putJson(
                        admin,
                        "/api/admin/menus/{date}",
                        fullMenu(),
                        clock.today().minusDays(1)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("MENU_DATE_PAST"));
    }

    @Test
    void switchedOffCatalogueItemsCannotBeAddedButStayOnMenusThatHaveThem() throws Exception {
        LocalDate date = futureDay(clock);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", fullMenu(), date)).andExpect(status().isOk());

        String bhindi = unique("Bhindi");
        String bhindiId = item("{\"kind\":\"SABJI\",\"name\":\"%s\",\"active\":false}".formatted(bhindi));
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", """
                        {"lateOrdersEnabled":true,"items":[{"catalogueItemId":"%s","available":true}]}""".formatted(bhindiId), date))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$['fields']['items[0]']").value(bhindi + " is switched off in the catalogue"));

        mvc.perform(putJson(admin, "/api/admin/catalogue/{id}", """
                        {"kind":"EXTRA","name":"Old extra %s","price":15,"active":false}""".formatted(extra.substring(0, 8)), extra))
                .andExpect(status().isOk());
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", fullMenu(), date))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[4].catalogueActive").value(false));
    }

    @Test
    void publishingNeedsASabjiOrDalAndABread() throws Exception {
        LocalDate date = futureDay(clock);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", """
                        {"lateOrdersEnabled":true,"items":[
                          {"catalogueItemId":"%s","available":true},{"catalogueItemId":"%s","available":false}]}""".formatted(sabji, roti), date))
                .andExpect(status().isOk());
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/publish", date))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("MENU_INCOMPLETE"))
                .andExpect(jsonPath("$.detail")
                        .value("Add at least one available sabji or dal and one bread before publishing"));

        // Rice alone cannot make a Half: every tiffin starts with a bread pair.
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", """
                        {"lateOrdersEnabled":true,"items":[
                          {"catalogueItemId":"%s","available":true},{"catalogueItemId":"%s","available":true},
                          {"catalogueItemId":"%s","available":true}]}""".formatted(sabji, dal, rice), date))
                .andExpect(status().isOk());
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/publish", date))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("MENU_INCOMPLETE"));

        // A dal and a bread are enough (Half only until a rice is added).
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", """
                        {"lateOrdersEnabled":true,"items":[
                          {"catalogueItemId":"%s","available":true},{"catalogueItemId":"%s","available":true}]}""".formatted(dal, roti), date))
                .andExpect(status().isOk());
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/publish", date)).andExpect(status().isOk());
    }

    @Test
    void aPublishedMenuIsPublicWithStandardPricesAndNoInternalNumbers() throws Exception {
        LocalDate date = futureDay(clock);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", fullMenu(), date)).andExpect(status().isOk());
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/publish", date))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.publishedAt").isNotEmpty());
        // Publishing twice is harmless.
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/publish", date)).andExpect(status().isOk());

        mvc.perform(get("/api/public/menus/{date}", date))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.date").value(date.toString()))
                .andExpect(jsonPath("$.orderingState").value("OPEN"))
                .andExpect(jsonPath("$.standardPrices.half").value(60.0))
                .andExpect(jsonPath("$.standardPrices.full").value(80.0))
                .andExpect(jsonPath("$.soldOut").value(false))
                .andExpect(jsonPath("$.dishes.length()").value(2))
                .andExpect(jsonPath("$.dishes[1].kind").value("DAL"))
                .andExpect(jsonPath("$.bases[0].kind").value("BREAD"))
                .andExpect(jsonPath("$.bases[0].setSize").value(4))
                .andExpect(jsonPath("$.bases[1].kind").value("RICE"))
                .andExpect(jsonPath("$.bases[1].setSize").isEmpty())
                .andExpect(jsonPath("$.extras[0].price").value(15.0))
                .andExpect(content().string(not(Matchers.containsString("imit"))))
                .andExpect(content().string(not(Matchers.containsString("catalogueItemId"))))
                .andExpect(content().string(not(Matchers.containsString("locationCharge"))));
    }

    @Test
    void unavailableItemsAndZeroLimitsShowAsSoldOut() throws Exception {
        LocalDate date = futureDay(clock);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", """
                        {"lateOrdersEnabled":true,"tiffinLimit":0,"items":[
                          {"catalogueItemId":"%s","available":true},
                          {"catalogueItemId":"%s","itemLimit":0,"available":true},
                          {"catalogueItemId":"%s","available":true},
                          {"catalogueItemId":"%s","available":false}]}""".formatted(sabji, dal, roti, rice), date))
                .andExpect(status().isOk());
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/publish", date)).andExpect(status().isOk());

        mvc.perform(get("/api/public/menus/{date}", date))
                .andExpect(jsonPath("$.soldOut").value(true))
                .andExpect(jsonPath("$.dishes[0].soldOut").value(false))
                .andExpect(jsonPath("$.dishes[1].soldOut").value(true))
                .andExpect(jsonPath("$.bases[1].soldOut").value(true));
    }

    @Test
    void closeOrderingMovesTheClosingTimeToNow() throws Exception {
        LocalDate date = futureDay(clock);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", fullMenu(), date)).andExpect(status().isOk());
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/close-ordering", date))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("MENU_NOT_PUBLISHED"));

        mvc.perform(postAs(admin, "/api/admin/menus/{date}/publish", date)).andExpect(status().isOk());
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/close-ordering", date))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderingState").value("CLOSED"));
        mvc.perform(get("/api/public/menus/{date}", date))
                .andExpect(jsonPath("$.orderingState").value("CLOSED"));
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/close-ordering", date))
                .andExpect(jsonPath("$.code").value("ORDERING_ALREADY_CLOSED"));
    }

    @Test
    void theUpcomingListShowsPublishedMenusOnly() throws Exception {
        LocalDate published = clock.today().plusDays(3);
        LocalDate draft = clock.today().plusDays(4);
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", fullMenu(), published))
                .andExpect(status().isOk());
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/publish", published)).andExpect(status().isOk());
        mvc.perform(putJson(admin, "/api/admin/menus/{date}", fullMenu(), draft))
                .andExpect(status().isOk());

        mvc.perform(get("/api/public/menus"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].date").value(hasItem(published.toString())))
                .andExpect(jsonPath("$[*].date").value(not(hasItem(draft.toString()))));

        mvc.perform(getAs(admin, "/api/admin/menus"))
                .andExpect(jsonPath("$[*].date").value(hasItem(draft.toString())));
        mvc.perform(getAs(admin, "/api/admin/dashboard"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.today").value(clock.today().toString()))
                .andExpect(jsonPath("$.menuDays.length()").value(6))
                .andExpect(jsonPath("$.catalogue.dishes").value(Matchers.greaterThanOrEqualTo(2)))
                .andExpect(jsonPath("$.customers.pending").isNumber());
    }

    @Test
    void onlyAdminsBuildMenus() throws Exception {
        Session customer = signupCustomer();
        LocalDate date = futureDay(clock);
        mvc.perform(putJson(customer, "/api/admin/menus/{date}", fullMenu(), date))
                .andExpect(status().isForbidden());
        mvc.perform(getAs(customer, "/api/admin/dashboard")).andExpect(status().isForbidden());
    }
}
