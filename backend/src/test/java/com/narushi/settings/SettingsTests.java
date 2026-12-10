package com.narushi.settings;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.narushi.IntegrationTest;
import org.junit.jupiter.api.Test;

class SettingsTests extends IntegrationTest {

    private static final String DEFAULTS = """
            {"defaultDeadlineTime":"10:30","defaultClosingTime":"12:00","standardHalfPrice":60,
             "standardFullPrice":80,"confirmedByText":"11:00","whatsappNumber":""}""";

    @Test
    void adminChangesBusinessDefaults() throws Exception {
        Session admin = createAdminAndLogin();
        try {
            mvc.perform(putJson(admin, "/api/admin/settings", """
                            {"defaultDeadlineTime":"10:00","defaultClosingTime":"11:45","standardHalfPrice":65,
                             "standardFullPrice":85.5,"confirmedByText":"10:45","whatsappNumber":"98765 43210"}""")).andExpect(status().isOk());
            mvc.perform(getAs(admin, "/api/admin/settings"))
                    .andExpect(jsonPath("$.defaultDeadlineTime").value("10:00"))
                    .andExpect(jsonPath("$.defaultClosingTime").value("11:45"))
                    .andExpect(jsonPath("$.standardHalfPrice").value(65.0))
                    .andExpect(jsonPath("$.standardFullPrice").value(85.5))
                    .andExpect(jsonPath("$.whatsappNumber").value("+919876543210"));
        } finally {
            mvc.perform(putJson(admin, "/api/admin/settings", DEFAULTS)).andExpect(status().isOk());
        }
        mvc.perform(getAs(admin, "/api/admin/settings"))
                .andExpect(jsonPath("$.whatsappNumber").isEmpty());
    }

    @Test
    void deadlineCannotBeAfterClosingTime() throws Exception {
        Session admin = createAdminAndLogin();
        mvc.perform(putJson(admin, "/api/admin/settings", DEFAULTS.replace("\"10:30\"", "\"12:30\"")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.defaultDeadlineTime").exists());
        mvc.perform(putJson(admin, "/api/admin/settings", DEFAULTS.replace("\"10:30\"", "\"25:00\"")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.defaultDeadlineTime").value("Enter a time like 10:30"));
    }

    @Test
    void customersCannotReadSettings() throws Exception {
        mvc.perform(getAs(signupCustomer(), "/api/admin/settings")).andExpect(status().isForbidden());
    }
}
