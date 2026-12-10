package com.narushi.customer;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.narushi.IntegrationTest;
import com.narushi.delivery.DeliveryArea;
import com.narushi.delivery.DeliveryAreaRepository;
import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

class CustomerApprovalTests extends IntegrationTest {

    @Autowired
    DeliveryAreaRepository deliveryAreas;

    @Test
    void pendingListShowsTheCustomerWithTheirAddressAndWhetherThePincodeIsServed() throws Exception {
        Session admin = createAdminAndLogin();
        Session customer = signupCustomer(); // signs up with pincode 380015, not yet served
        String id = userId(customer).toString();

        mvc.perform(getAs(admin, "/api/admin/customers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '%s')].mobile".formatted(id)).value(hasItem(customer.mobile())))
                .andExpect(jsonPath("$[?(@.id == '%s')].defaultAddress.pincode".formatted(id))
                        .value(hasItem("380015")))
                .andExpect(jsonPath("$[?(@.id == '%s')].defaultAddress.pincodeServed".formatted(id))
                        .value(hasItem(false)));

        if (deliveryAreas.findServedPincodes(java.util.List.of("380015")).isEmpty()) {
            deliveryAreas.save(new DeliveryArea("380015", "Satellite", BigDecimal.ZERO));
        }
        mvc.perform(getAs(admin, "/api/admin/customers"))
                .andExpect(jsonPath("$[?(@.id == '%s')].defaultAddress.pincodeServed".formatted(id))
                        .value(hasItem(true)));
    }

    @Test
    void approveRejectAndBlockFollowTheAllowedChanges() throws Exception {
        Session admin = createAdminAndLogin();
        Session customer = signupCustomer();
        String id = userId(customer).toString();

        // Blocking someone not yet approved is not allowed.
        mvc.perform(postAs(admin, "/api/admin/customers/{id}/block", id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("INVALID_APPROVAL_CHANGE"));

        mvc.perform(postAs(admin, "/api/admin/customers/{id}/approve", id)).andExpect(status().isNoContent());
        mvc.perform(getAs(customer, "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("APPROVED"));
        mvc.perform(getAs(admin, "/api/admin/customers"))
                .andExpect(jsonPath("$[*].id").value(not(hasItem(id))));

        mvc.perform(postAs(admin, "/api/admin/customers/{id}/block", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\":\"Unpaid for 3 weeks\"}"))
                .andExpect(status().isNoContent());
        mvc.perform(getAs(customer, "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("BLOCKED"))
                .andExpect(jsonPath("$.customer.approvalNote").value("Unpaid for 3 weeks"));

        // Approving a blocked customer unblocks them.
        mvc.perform(postAs(admin, "/api/admin/customers/{id}/approve", id)).andExpect(status().isNoContent());
        mvc.perform(getAs(customer, "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("APPROVED"));
    }

    @Test
    void bulkApproveApprovesOnlyPendingCustomers() throws Exception {
        Session admin = createAdminAndLogin();
        Session pending1 = signupCustomer();
        Session pending2 = signupCustomer();
        Session rejected = signupCustomer();
        Session blocked = signupCustomer();
        mvc.perform(postAs(admin, "/api/admin/customers/{id}/reject", userId(rejected)))
                .andExpect(status().isNoContent());
        mvc.perform(postAs(admin, "/api/admin/customers/{id}/approve", userId(blocked)))
                .andExpect(status().isNoContent());
        mvc.perform(postAs(admin, "/api/admin/customers/{id}/block", userId(blocked)))
                .andExpect(status().isNoContent());

        mvc.perform(postJson(admin, "/api/admin/customers/approve", """
                        {"customerIds":["%s","%s","%s","%s","%s"]}""".formatted(
                        userId(pending1), userId(pending2), userId(rejected), userId(blocked), UUID.randomUUID())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approved").value(2));

        mvc.perform(getAs(pending1, "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("APPROVED"));
        mvc.perform(getAs(pending2, "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("APPROVED"));
        mvc.perform(getAs(rejected, "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("REJECTED"));
        mvc.perform(getAs(blocked, "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("BLOCKED"));

        mvc.perform(postJson(admin, "/api/admin/customers/approve", "{\"customerIds\":[]}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.customerIds").exists());
    }

    @Test
    void bulkBlockBlocksOnlyApprovedCustomersWithTheNote() throws Exception {
        Session admin = createAdminAndLogin();
        Session approved1 = signupCustomer();
        Session approved2 = signupCustomer();
        Session pending = signupCustomer();
        for (Session s : java.util.List.of(approved1, approved2)) {
            mvc.perform(postAs(admin, "/api/admin/customers/{id}/approve", userId(s)))
                    .andExpect(status().isNoContent());
        }

        mvc.perform(postJson(admin, "/api/admin/customers/block", """
                        {"customerIds":["%s","%s","%s"],"note":"Unpaid for 3 weeks"}""".formatted(
                                userId(approved1), userId(approved2), userId(pending))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.blocked").value(2));

        mvc.perform(getAs(approved1, "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("BLOCKED"))
                .andExpect(jsonPath("$.customer.approvalNote").value("Unpaid for 3 weeks"));
        mvc.perform(getAs(approved2, "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("BLOCKED"));
        mvc.perform(getAs(pending, "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("PENDING"));

        // The note is optional; blocking again skips those already blocked.
        mvc.perform(postJson(admin, "/api/admin/customers/block", """
                        {"customerIds":["%s"]}""".formatted(userId(approved1))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.blocked").value(0));
        mvc.perform(postJson(admin, "/api/admin/customers/block", """
                        {"customerIds":["%s"],"note":"%s"}""".formatted(userId(pending), "x".repeat(501))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.note").exists());
    }

    @Test
    void onlyAdminsDecideInBulk() throws Exception {
        Session customer = signupCustomer();
        String body = "{\"customerIds\":[\"%s\"]}".formatted(userId(customer));
        mvc.perform(postJson(customer, "/api/admin/customers/approve", body)).andExpect(status().isForbidden());
        mvc.perform(postJson(customer, "/api/admin/customers/block", body)).andExpect(status().isForbidden());
        mvc.perform(getAs(customer, "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("PENDING"));
    }

    @Test
    void rejectedCustomersCanStillLogInAndSeeWhy() throws Exception {
        Session admin = createAdminAndLogin();
        Session customer = signupCustomer();

        mvc.perform(postAs(admin, "/api/admin/customers/{id}/reject", userId(customer))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\":\"We don't deliver to your area yet\"}"))
                .andExpect(status().isNoContent());

        mvc.perform(getAs(login(customer.mobile(), PASSWORD), "/api/me"))
                .andExpect(jsonPath("$.customer.approvalStatus").value("REJECTED"))
                .andExpect(jsonPath("$.customer.approvalNote").value("We don't deliver to your area yet"));
    }
}
