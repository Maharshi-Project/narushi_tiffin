package com.narushi.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.narushi.common.ApiException;
import com.narushi.order.OrderRequests.PlaceOrder;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.json.JsonMapper;

class CapacityTests extends OrderTestSupport {

    @Autowired
    CustomerOrderService orders;

    @Autowired
    JsonMapper json;

    @Test
    void theTiffinLimitCountsPlacedOrdersAndShowsSoldOut() throws Exception {
        publishMenu(3, null, null, true);
        placeHalf(2);
        place(customer, draft(List.of(half(sabji, roti, 2)), List.of()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SOLD_OUT"))
                .andExpect(
                        jsonPath("$.detail").value("Not enough tiffins are left for this order. Please order fewer."));
        placeHalf(1);
        publicMenu().andExpect(jsonPath("$.soldOut").value(true));
        place(customer, draft(List.of(half(sabji, roti, 1)), List.of()))
                .andExpect(
                        jsonPath("$.detail").value("Sorry! Today's tiffins are sold out. Thank you for your support!"));
    }

    @Test
    void dishAndExtraLimitsCountPairsAndQuantities() throws Exception {
        publishMenu(null, 3, 2, true);
        // Two Full tiffins with sev tomato use two of the three sev tomato pairs.
        place(customer, draft(List.of(full(sabji, roti, dal, rice, 2)), List.of(extra(jamun, 2))))
                .andExpect(status().isCreated());
        publicMenu()
                .andExpect(jsonPath("$.dishes[0].soldOut").value(false))
                .andExpect(jsonPath("$.extras[0].soldOut").value(true));
        place(customer, draft(List.of(half(sabji, roti, 2)), List.of()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SOLD_OUT"));
        place(customer, draft(List.of(half(dal, roti, 5)), List.of(extra(jamun, 1))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail")
                        .value(org.hamcrest.Matchers.endsWith("is sold out. Please choose something else.")));
    }

    @Test
    void cancelledOrdersReleaseTheirShare() throws Exception {
        publishMenu(2, null, null, true);
        String id = placeHalf(2);
        mvc.perform(postAs(customer, "/api/orders/{id}/cancel", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));
        placeHalf(2);
    }

    @Test
    void lateOrdersHoldNothingUntilConfirmedAndAreCheckedThen() throws Exception {
        publishMenu(2, null, null, true);
        at("11:00");
        String late = placeHalf(2);
        publicMenu().andExpect(jsonPath("$.soldOut").value(false));

        // Meanwhile a regular order fills the limit; the late order no longer fits.
        at("10:00");
        placeHalf(1);
        at("11:05");
        mvc.perform(postAs(admin, "/api/admin/orders/{id}/confirm", late))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SOLD_OUT"));
    }

    @Test
    void concurrentOrdersNeverOversell() throws Exception {
        publishMenu(5, null, null, true);
        UUID customerId = userId(customer);
        var order = json.readValue(draft(List.of(half(sabji, roti, 1)), List.of()), OrderDraft.class);
        ExecutorService pool = Executors.newFixedThreadPool(8);
        List<Callable<Boolean>> attempts = new ArrayList<>();
        for (int i = 0; i < 12; i++) {
            attempts.add(() -> {
                try {
                    orders.place(customerId, new PlaceOrder(day, UUID.randomUUID(), order));
                    return true;
                } catch (ApiException e) {
                    assertThat(e.code()).isEqualTo("SOLD_OUT");
                    return false;
                }
            });
        }
        int placed = 0;
        for (Future<Boolean> result : pool.invokeAll(attempts)) {
            placed += result.get() ? 1 : 0;
        }
        pool.shutdown();
        assertThat(placed).isEqualTo(5);
        publicMenu().andExpect(jsonPath("$.soldOut").value(true));
    }
}
