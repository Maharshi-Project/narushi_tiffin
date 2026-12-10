package com.narushi.order;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.narushi.IntegrationTest;
import com.narushi.delivery.DeliveryArea;
import com.narushi.delivery.DeliveryAreaRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

/**
 * A served pincode (₹10 location charge), an approved customer, a catalogue and a published far-future menu, with the
 * test clock at 09:00 on that day (before the 10:30 deadline).
 */
abstract class OrderTestSupport extends IntegrationTest {

    static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    static final String PINCODE = "411001";
    private static final AtomicInteger NEXT_DAY = new AtomicInteger(1000);

    @Autowired
    DeliveryAreaRepository areas;

    Session admin;
    Session customer;
    String addressId;
    LocalDate day;
    // Catalogue item ids, then the menu item ids that orders use.
    String sabjiId;
    String dalId;
    String rotiId;
    String riceId;
    String jamunId;
    String sabji;
    String dal;
    String roti;
    String rice;
    String jamun;

    @BeforeEach
    void kitchenWithACustomerAndAMenu() throws Exception {
        if (areas.findByPincodeAndActiveTrue(PINCODE).isEmpty()) {
            areas.save(new DeliveryArea(PINCODE, "Shivajinagar", new BigDecimal("10.00")));
        }
        admin = createAdminAndLogin();
        customer = approvedCustomer(PINCODE);
        addressId = JsonPath.read(body(mvc.perform(getAs(customer, "/api/me/addresses"))), "$[0].id");

        sabjiId = item("{\"kind\":\"SABJI\",\"name\":\"%s\"}".formatted(unique("Sev Tomato")));
        dalId = item("{\"kind\":\"DAL\",\"name\":\"%s\"}".formatted(unique("Mug Dal")));
        rotiId = item("{\"kind\":\"BREAD\",\"name\":\"%s\",\"setSize\":4}".formatted(unique("Roti")));
        riceId = item("{\"kind\":\"RICE\",\"name\":\"%s\"}".formatted(unique("Rice")));
        jamunId = item("{\"kind\":\"EXTRA\",\"name\":\"%s\",\"price\":15}".formatted(unique("Gulab Jamun")));

        day = LocalDate.now(IST).plusDays(NEXT_DAY.getAndIncrement());
        at("09:00");
        publishMenu(null, null, null, true);
    }

    Session approvedCustomer(String pincode) throws Exception {
        Session session = signupCustomer(pincode);
        mvc.perform(postAs(admin, "/api/admin/customers/{id}/approve", userId(session)))
                .andExpect(status().isNoContent());
        return session;
    }

    /** Saves and publishes the menu; null limits mean none. Returns nothing: menu item ids land in the fields. */
    void publishMenu(Integer tiffinLimit, Integer sabjiLimit, Integer jamunLimit, boolean lateOrders) throws Exception {
        String menu =
                """
                {"lateOrdersEnabled":%s,"tiffinLimit":%s,"items":[
                  {"catalogueItemId":"%s","itemLimit":%s,"available":true},
                  {"catalogueItemId":"%s","available":true},
                  {"catalogueItemId":"%s","available":true},
                  {"catalogueItemId":"%s","available":true},
                  {"catalogueItemId":"%s","itemLimit":%s,"available":true}]}""".formatted(lateOrders, tiffinLimit, sabjiId, sabjiLimit, dalId, rotiId, riceId, jamunId, jamunLimit);
        String saved = body(mvc.perform(putJson(admin, "/api/admin/menus/{date}", menu, day))
                .andExpect(status().isOk()));
        mvc.perform(postAs(admin, "/api/admin/menus/{date}/publish", day)).andExpect(status().isOk());
        List<String> ids = JsonPath.read(saved, "$.items[*].id");
        sabji = ids.get(0);
        dal = ids.get(1);
        roti = ids.get(2);
        rice = ids.get(3);
        jamun = ids.get(4);
    }

    String item(String json) throws Exception {
        return JsonPath.read(
                body(mvc.perform(postJson(admin, "/api/admin/catalogue", json)).andExpect(status().isCreated())),
                "$.id");
    }

    /** Moves the test clock to a time on the menu day, e.g. "11:00". */
    void at(String time) {
        testClock.set(day.atTime(LocalTime.parse(time)).atZone(IST).toInstant());
    }

    static String half(String dish, String base, int quantity) {
        return "{\"pairs\":[{\"dishId\":\"%s\",\"baseId\":\"%s\"}],\"quantity\":%d}".formatted(dish, base, quantity);
    }

    static String full(String dish1, String base1, String dish2, String base2, int quantity) {
        return "{\"pairs\":[{\"dishId\":\"%s\",\"baseId\":\"%s\"},{\"dishId\":\"%s\",\"baseId\":\"%s\"}],\"quantity\":%d}"
                .formatted(dish1, base1, dish2, base2, quantity);
    }

    static String extra(String item, int quantity) {
        return "{\"menuItemId\":\"%s\",\"quantity\":%d}".formatted(item, quantity);
    }

    String draft(List<String> tiffins, List<String> extras) {
        return "{\"addressId\":\"%s\",\"tiffins\":[%s],\"extras\":[%s]}"
                .formatted(addressId, String.join(",", tiffins), String.join(",", extras));
    }

    String placeJson(String draft) {
        return placeJson(draft, UUID.randomUUID());
    }

    String placeJson(String draft, UUID key) {
        return "{\"menuDate\":\"%s\",\"idempotencyKey\":\"%s\",\"order\":%s}".formatted(day, key, draft);
    }

    ResultActions place(Session who, String draft) throws Exception {
        return mvc.perform(postJson(who, "/api/orders", placeJson(draft)));
    }

    /** Places a Half sev tomato + roti order and returns its id. */
    String placeHalf(int quantity) throws Exception {
        return JsonPath.read(
                body(place(customer, draft(List.of(half(sabji, roti, quantity)), List.of()))
                        .andExpect(status().isCreated())),
                "$.id");
    }

    ResultActions publicMenu() throws Exception {
        return mvc.perform(get("/api/public/menus/{date}", day));
    }

    static String body(ResultActions result) throws Exception {
        return result.andReturn().getResponse().getContentAsString();
    }
}
