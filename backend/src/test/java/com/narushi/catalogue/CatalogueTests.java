package com.narushi.catalogue;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.narushi.IntegrationTest;
import org.junit.jupiter.api.Test;

class CatalogueTests extends IntegrationTest {

    @Test
    void adminAddsDishesBreadsRiceAndExtrasWithTheirOwnFields() throws Exception {
        Session admin = createAdminAndLogin();
        String roti = unique("Roti");

        mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"BREAD","name":"%s","description":"Soft phulka","setSize":4}""".formatted(roti)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("BREAD"))
                .andExpect(jsonPath("$.setSize").value(4))
                .andExpect(jsonPath("$.active").value(true));

        mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"RICE","name":"%s","description":"With jeera"}""".formatted(unique("Jeera Rice"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("RICE"))
                .andExpect(jsonPath("$.setSize").isEmpty());

        mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"EXTRA","name":"%s","price":15}""".formatted(unique("Gulab Jamun"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.price").value(15));

        mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"SABJI","name":"%s"}""".formatted(unique("Sev Tomato"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.setSize").isEmpty())
                .andExpect(jsonPath("$.price").isEmpty());
    }

    @Test
    void kindSpecificFieldsAreChecked() throws Exception {
        Session admin = createAdminAndLogin();

        mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"EXTRA","name":"%s"}""".formatted(unique("Papad"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.price").value("Enter the price of this extra"));
        mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"DAL","name":"%s","price":20}""".formatted(unique("Mug Dal"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.price").exists());
        mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"SABJI","name":"%s","setSize":4}""".formatted(unique("Bhindi"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.setSize").value("Only breads have a set size"));
        mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"RICE","name":"%s","setSize":2}""".formatted(unique("Pulao"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.setSize").value("Only breads have a set size"));
    }

    @Test
    void namesAreUniquePerKindIgnoringCase() throws Exception {
        Session admin = createAdminAndLogin();
        String name = unique("Puri");
        mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"BREAD","name":"%s","setSize":5}""".formatted(name)))
                .andExpect(status().isCreated());
        mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"BREAD","name":"%s"}""".formatted(name.toUpperCase())))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.name").value("There is already an item with this name"));
        // Another kind may share the name.
        mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"RICE","name":"%s"}""".formatted(name)))
                .andExpect(status().isCreated());
    }

    @Test
    void itemsAreSwitchedOffNotDeletedAndSearchCanHideThem() throws Exception {
        Session admin = createAdminAndLogin();
        String name = unique("Pata Gobi");
        String body = mvc.perform(postJson(admin, "/api/admin/catalogue", """
                        {"kind":"SABJI","name":"%s"}""".formatted(name)))
                .andReturn()
                .getResponse()
                .getContentAsString();
        String id = JsonPath.read(body, "$.id");

        mvc.perform(putJson(admin, "/api/admin/catalogue/{id}", """
                        {"kind":"SABJI","name":"%s","active":false}""".formatted(name), id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));

        String search = name.substring(name.length() - 8);
        mvc.perform(getAs(admin, "/api/admin/catalogue?q=" + search))
                .andExpect(jsonPath("$[*].id").value(hasItem(id)));
        mvc.perform(getAs(admin, "/api/admin/catalogue?includeInactive=false&q=" + search))
                .andExpect(jsonPath("$[*].id").value(not(hasItem(id))));

        mvc.perform(putJson(admin, "/api/admin/catalogue/{id}", """
                        {"kind":"DAL","name":"%s"}""".formatted(name), id))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.kind").exists());
    }

    @Test
    void onlyAdminsManageTheCatalogue() throws Exception {
        mvc.perform(get("/api/admin/catalogue")).andExpect(status().isUnauthorized());
        Session customer = signupCustomer();
        mvc.perform(getAs(customer, "/api/admin/catalogue")).andExpect(status().isForbidden());
        mvc.perform(postJson(customer, "/api/admin/catalogue", """
                        {"kind":"SABJI","name":"Hack"}""")).andExpect(status().isForbidden());
    }
}
