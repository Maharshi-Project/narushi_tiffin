package com.narushi.delivery;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.narushi.IntegrationTest;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

class DeliveryAreaTests extends IntegrationTest {

    @Autowired
    DeliveryAreaRepository areas;

    private static String randomPincode() {
        return String.valueOf(ThreadLocalRandom.current().nextInt(500_000, 999_999));
    }

    @Test
    void adminAddsAPincodeWithALocationChargeAndCanSwitchItOff() throws Exception {
        Session admin = createAdminAndLogin();
        String pincode = randomPincode();

        String body = mvc.perform(postJson(admin, "/api/admin/delivery-areas", """
                        {"pincode":"%s","name":"Satellite","locationCharge":10}""".formatted(pincode)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.locationCharge").value(10))
                .andExpect(jsonPath("$.active").value(true))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String id = JsonPath.read(body, "$.id");
        org.assertj.core.api.Assertions.assertThat(areas.findServedPincodes(List.of(pincode)))
                .containsExactly(pincode);

        mvc.perform(putJson(admin, "/api/admin/delivery-areas/{id}", """
                        {"pincode":"%s","name":"Satellite West","locationCharge":5,"active":false}""".formatted(pincode), id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Satellite West"))
                .andExpect(jsonPath("$.active").value(false));
        org.assertj.core.api.Assertions.assertThat(areas.findServedPincodes(List.of(pincode)))
                .isEmpty();
    }

    @Test
    void aPincodeIsAddedOnceAndNeverChanged() throws Exception {
        Session admin = createAdminAndLogin();
        String pincode = randomPincode();
        String body = mvc.perform(postJson(admin, "/api/admin/delivery-areas", """
                        {"pincode":"%s","name":"Bopal","locationCharge":0}""".formatted(pincode)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();

        mvc.perform(postJson(admin, "/api/admin/delivery-areas", """
                        {"pincode":"%s","name":"Again","locationCharge":0}""".formatted(pincode)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.pincode").value("This pincode is already a delivery area"));

        mvc.perform(putJson(admin, "/api/admin/delivery-areas/{id}", """
                        {"pincode":"%s","name":"Bopal","locationCharge":0}""".formatted(randomPincode()), (String)
                        JsonPath.read(body, "$.id")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.pincode").exists());

        mvc.perform(postJson(admin, "/api/admin/delivery-areas", """
                        {"pincode":"%s","name":"Negative","locationCharge":-1}""".formatted(randomPincode())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.locationCharge").exists());
    }

    @Test
    void customersCannotManageDeliveryAreas() throws Exception {
        Session customer = signupCustomer();
        mvc.perform(getAs(customer, "/api/admin/delivery-areas")).andExpect(status().isForbidden());
    }
}
