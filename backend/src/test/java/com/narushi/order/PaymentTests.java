package com.narushi.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

class PaymentTests extends BillingTestSupport {

    @Test
    void paymentsGoToTheOldestBillFirstAndNeverExceedWhatIsOwed() throws Exception {
        String firstBill = billIdOf(deliveredHalf());
        sundayAfterTheWeek();
        mvc.perform(postAs(admin, "/api/admin/bills/{id}/finalise", firstBill)).andExpect(status().isOk());
        useDay(day.plusWeeks(1));
        String secondBill = billIdOf(deliveredHalf());

        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "100")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.allocations", hasSize(2)))
                .andExpect(jsonPath("$.allocations[?(@.billId == '%s')].amount".formatted(firstBill))
                        .value(org.hamcrest.Matchers.hasItem(70.0)))
                .andExpect(jsonPath("$.allocations[?(@.billId == '%s')].amount".formatted(secondBill))
                        .value(org.hamcrest.Matchers.hasItem(30.0)));
        mvc.perform(getAs(customer, "/api/bills"))
                .andExpect(jsonPath("$.owed").value(40.0))
                .andExpect(jsonPath("$.overdue").value(0))
                .andExpect(jsonPath("$.bills[0].settlement").value("PARTIALLY_PAID"))
                .andExpect(jsonPath("$.bills[1].settlement").value("PAID"));

        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "50")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PAYMENT_EXCEEDS_OWED"))
                .andExpect(jsonPath("$.detail").value(containsString("owes ₹40")));
        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "40")))
                .andExpect(status().isCreated());
        mvc.perform(postJson(admin, "/api/admin/payments", paymentJson(customer, "1")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("NOTHING_OWED"));

        mvc.perform(getAs(admin, "/api/admin/customers/{id}/account", userId(customer)))
                .andExpect(jsonPath("$.owed").value(0.0))
                .andExpect(jsonPath("$.payments", hasSize(2)))
                .andExpect(jsonPath("$.bills", hasSize(2)));
        mvc.perform(getAs(customer, "/api/bills/{id}", secondBill))
                .andExpect(jsonPath("$.payments", hasSize(2)))
                .andExpect(jsonPath("$.payments[0].method").value("UPI"));
    }

    @Test
    void aPaymentDateCannotBeInTheFuture() throws Exception {
        deliveredHalf();
        String json = """
                {"customerId":"%s","amount":10,"method":"CASH","paidOn":"%s"}""".formatted(userId(customer), day.plusDays(1));
        mvc.perform(postJson(admin, "/api/admin/payments", json))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.paidOn").value("The date cannot be in the future"));
    }

    @Test
    void customersWhoOweAreListedMostOverdueFirst() throws Exception {
        String billId = billIdOf(deliveredHalf());
        sundayAfterTheWeek();
        mvc.perform(postAs(admin, "/api/admin/bills/{id}/finalise", billId)).andExpect(status().isOk());
        String path = "$[?(@.customer.id == '%s')]".formatted(userId(customer));
        mvc.perform(getAs(admin, "/api/admin/debtors"))
                .andExpect(jsonPath(path + ".owed").value(org.hamcrest.Matchers.hasItem(70.0)))
                .andExpect(jsonPath(path + ".overdue").value(org.hamcrest.Matchers.hasItem(70.0)))
                .andExpect(jsonPath(path + ".unpaidBills").value(org.hamcrest.Matchers.hasItem(1)));
        mvc.perform(getAs(customer, "/api/admin/debtors")).andExpect(status().isForbidden());
    }

    /** Two admins recording the full amount at once: the billing lock lets only one through (BUSINESS_RULES §11). */
    @Test
    void concurrentPaymentsCannotOverpay() throws Exception {
        deliveredHalf();
        String json = paymentJson(customer, "70");
        ExecutorService pool = Executors.newFixedThreadPool(4);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        for (int i = 0; i < 4; i++) {
            Callable<Integer> pay = () -> {
                start.await();
                return mvc.perform(postJson(admin, "/api/admin/payments", json))
                        .andReturn()
                        .getResponse()
                        .getStatus();
            };
            results.add(pool.submit(pay));
        }
        start.countDown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : results) {
            statuses.add(f.get());
        }
        pool.shutdown();
        assertThat(statuses).filteredOn(s -> s == 201).hasSize(1);
        assertThat(statuses).filteredOn(s -> s == 409).hasSize(3);
        mvc.perform(getAs(customer, "/api/bills")).andExpect(jsonPath("$.owed").value(0.0));
    }

    @Test
    void theOriginalQrImageIsUploadedAndServedUnchanged() throws Exception {
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4, 5};
        mvc.perform(multipart("/api/admin/payment-settings/qr")
                        .file(new MockMultipartFile("file", "not-an-image.png", "image/png", "hello".getBytes()))
                        .cookie(admin.cookies())
                        .with(csrf()))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.file").value("Upload a PNG, JPEG or WebP image"));
        mvc.perform(putJson(admin, "/api/admin/payment-settings", "{\"enabled\":true}"));
        mvc.perform(multipart("/api/admin/payment-settings/qr")
                        .file(new MockMultipartFile("file", "shop qr.png", "application/octet-stream", png))
                        .cookie(admin.cookies())
                        .with(csrf()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasQr").value(true))
                .andExpect(jsonPath("$.qrFilename").value("shop qr.png"));
        mvc.perform(putJson(admin, "/api/admin/payment-settings", "{\"upiId\":\"not a upi\",\"enabled\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.upiId").value("Enter a UPI ID like name@bank"));

        mvc.perform(putJson(admin, "/api/admin/payment-settings", "{\"upiId\":\"\",\"enabled\":false}"))
                .andExpect(status().isOk());
        mvc.perform(getAs(customer, "/api/payment-info"))
                .andExpect(jsonPath("$.enabled").value(false));
        mvc.perform(getAs(customer, "/api/payment-info/qr")).andExpect(status().isNotFound());

        mvc.perform(putJson(
                        admin,
                        "/api/admin/payment-settings",
                        "{\"upiId\":\"narushi@okbank\",\"displayName\":\"Narushi Tiffin\",\"enabled\":true}"))
                .andExpect(status().isOk());
        mvc.perform(getAs(customer, "/api/payment-info"))
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.upiId").value("narushi@okbank"))
                .andExpect(jsonPath("$.hasQr").value(true));
        byte[] served = mvc.perform(getAs(customer, "/api/payment-info/qr?download=true"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"))
                .andExpect(header().string("Content-Disposition", containsString("attachment")))
                .andReturn()
                .getResponse()
                .getContentAsByteArray();
        assertThat(served).isEqualTo(png);
        mvc.perform(multipart("/api/admin/payment-settings/qr")
                        .file(new MockMultipartFile("file", "x.png", "image/png", png))
                        .cookie(customer.cookies())
                        .with(csrf()))
                .andExpect(status().isForbidden());
    }
}
