package com.narushi.customer;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.narushi.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class AddressTests extends IntegrationTest {

    private static final String OFFICE = """
            {"label":"  Office ","houseNumber":"Office 12","buildingOrSociety":"Titanium City Centre",
             "locality":"Prahlad Nagar","cityArea":"West Ahmedabad","pincode":"380015"}
            """;

    @Test
    void signupAddressIsTheDefaultAndMoreCanBeAdded() throws Exception {
        Session customer = signupCustomer();

        mvc.perform(postAs(customer, "/api/me/addresses")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(OFFICE))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.isDefault").value(false))
                .andExpect(jsonPath("$.label").value("Office"));

        mvc.perform(getAs(customer, "/api/me/addresses"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].isDefault").value(true))
                .andExpect(jsonPath("$[0].houseNumber").value("B-402"))
                .andExpect(jsonPath("$[0].label").isEmpty());
    }

    @Test
    void switchingTheDefaultAndRemovingTheOldOne() throws Exception {
        Session customer = signupCustomer();
        String homeId = firstAddressId(customer);
        String officeId = JsonPath.read(
                mvc.perform(postAs(customer, "/api/me/addresses")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(OFFICE))
                        .andReturn()
                        .getResponse()
                        .getContentAsString(),
                "$.id");

        mvc.perform(delete("/api/me/addresses/{id}", homeId)
                        .cookie(customer.cookies())
                        .with(csrf()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DEFAULT_ADDRESS"));

        mvc.perform(postAs(customer, "/api/me/addresses/{id}/default", officeId))
                .andExpect(status().isNoContent());
        mvc.perform(delete("/api/me/addresses/{id}", homeId)
                        .cookie(customer.cookies())
                        .with(csrf()))
                .andExpect(status().isNoContent());

        mvc.perform(getAs(customer, "/api/me/addresses"))
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(officeId))
                .andExpect(jsonPath("$[0].isDefault").value(true));
    }

    @Test
    void customersCannotSeeOrChangeSomeoneElsesAddress() throws Exception {
        Session owner = signupCustomer();
        Session other = signupCustomer();
        String ownersAddress = firstAddressId(owner);

        mvc.perform(put("/api/me/addresses/{id}", ownersAddress)
                        .cookie(other.cookies())
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(OFFICE))
                .andExpect(status().isNotFound());
        mvc.perform(postAs(other, "/api/me/addresses/{id}/default", ownersAddress))
                .andExpect(status().isNotFound());
    }

    @Test
    void adminsHaveNoAddressBook() throws Exception {
        Session admin = createAdminAndLogin();

        mvc.perform(getAs(admin, "/api/me/addresses")).andExpect(status().isForbidden());
    }

    private String firstAddressId(Session customer) throws Exception {
        return JsonPath.read(
                mvc.perform(getAs(customer, "/api/me/addresses"))
                        .andReturn()
                        .getResponse()
                        .getContentAsString(),
                "$[0].id");
    }
}
