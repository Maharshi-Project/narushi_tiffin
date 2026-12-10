package com.narushi.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.narushi.IntegrationTest;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

class AuthFlowTests extends IntegrationTest {

    @Test
    void signupCreatesAPendingCustomerAndLogsThemIn() throws Exception {
        Session session = signupCustomer();

        Cookie access = session.cookie("nt_access");
        assertThat(access).isNotNull();
        assertThat(access.isHttpOnly()).isTrue();
        assertThat(access.getPath()).isEqualTo("/api");
        assertThat(session.cookie("nt_refresh").getPath()).isEqualTo("/api/auth");

        mvc.perform(getAs(session, "/api/me"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mobile").value(session.mobile()))
                .andExpect(jsonPath("$.fullName").value("Asha Patel"))
                .andExpect(jsonPath("$.role").value("CUSTOMER"))
                .andExpect(jsonPath("$.mustChangePassword").value(false))
                .andExpect(jsonPath("$.customer.approvalStatus").value("PENDING"))
                .andExpect(jsonPath("$.customer.customerCode").value(org.hamcrest.Matchers.matchesPattern("C\\d{4,}")));
    }

    @Test
    void signupRejectsADuplicateMobileInAnyFormat() throws Exception {
        Session first = signupCustomer();
        String sameNumberTypedDifferently = "0" + first.mobile().substring(3);

        mvc.perform(post("/api/auth/signup")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signupJson(sameNumberTypedDifferently, "380015")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("MOBILE_TAKEN"));
    }

    @Test
    void signupReportsInvalidFieldsByName() throws Exception {
        mvc.perform(post("/api/auth/signup")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signupJson("12345", "38001")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
                .andExpect(jsonPath("$.fields['address.pincode']").value("Enter a 6-digit pincode"));
    }

    @Test
    void loginAcceptsTheMobileTypedAnyWay() throws Exception {
        Session signedUp = signupCustomer();
        String typedWithSpaces = "+91 " + signedUp.mobile().substring(3, 8) + " "
                + signedUp.mobile().substring(8);

        Session session = login(typedWithSpaces, PASSWORD);

        mvc.perform(getAs(session, "/api/me")).andExpect(status().isOk());
    }

    @Test
    void wrongPasswordAndUnknownMobileGetTheSameAnswer() throws Exception {
        Session signedUp = signupCustomer();
        for (String mobile : new String[] {signedUp.mobile(), randomMobile()}) {
            mvc.perform(post("/api/auth/login")
                            .with(csrf())
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"mobile\":\"%s\",\"password\":\"wrong-password\"}".formatted(mobile)))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"));
        }
    }

    @Test
    void stateChangingRequestsNeedTheCsrfToken() throws Exception {
        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mobile\":\"9876543210\",\"password\":\"x\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("CSRF_INVALID"));
    }

    @Test
    void refreshRotatesTheTokenAndDetectsReuse() throws Exception {
        Session session = signupCustomer();
        Cookie original = session.cookie("nt_refresh");

        MvcResult refreshed = mvc.perform(post("/api/auth/refresh").with(csrf()).cookie(original))
                .andExpect(status().isNoContent())
                .andReturn();
        Cookie rotated = refreshed.getResponse().getCookie("nt_refresh");
        assertThat(rotated.getValue()).isNotEqualTo(original.getValue());

        // Replaying the used token looks like theft: it fails and revokes the rotated token too.
        mvc.perform(post("/api/auth/refresh").with(csrf()).cookie(original))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SESSION_EXPIRED"));
        mvc.perform(post("/api/auth/refresh").with(csrf()).cookie(rotated)).andExpect(status().isUnauthorized());
    }

    @Test
    void anExpiredAccessCookieDoesNotBlockLoginOrRefresh() throws Exception {
        Session session = signupCustomer();
        Cookie garbageAccess = new Cookie("nt_access", "not-a-valid-jwt");

        mvc.perform(post("/api/auth/refresh").with(csrf()).cookie(garbageAccess, session.cookie("nt_refresh")))
                .andExpect(status().isNoContent());
    }

    @Test
    void logoutRevokesTheRefreshTokenAndClearsCookies() throws Exception {
        Session session = signupCustomer();

        MvcResult result = mvc.perform(postAs(session, "/api/auth/logout"))
                .andExpect(status().isNoContent())
                .andReturn();

        assertThat(result.getResponse().getCookie("nt_access").getMaxAge()).isZero();
        mvc.perform(post("/api/auth/refresh").with(csrf()).cookie(session.cookie("nt_refresh")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void customersCannotUseAdminEndpoints() throws Exception {
        Session customer = signupCustomer();

        mvc.perform(getAs(customer, "/api/admin/customers"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void temporaryPasswordForcesAChangeBeforeAnythingElse() throws Exception {
        Session admin = createAdminAndLogin();
        Session customer = signupCustomer();

        String body = mvc.perform(postAs(admin, "/api/admin/users/{id}/reset-password", userId(customer)))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString();
        String temporary = body.replaceAll(".*\"temporaryPassword\":\"([^\"]+)\".*", "$1");

        // The old session's refresh token was revoked by the reset.
        mvc.perform(post("/api/auth/refresh").with(csrf()).cookie(customer.cookie("nt_refresh")))
                .andExpect(status().isUnauthorized());

        Session withTemporary = login(customer.mobile(), temporary);
        mvc.perform(getAs(withTemporary, "/api/me"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mustChangePassword").value(true));
        mvc.perform(getAs(withTemporary, "/api/me/addresses"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("PASSWORD_CHANGE_REQUIRED"));

        MvcResult changed = mvc.perform(postAs(withTemporary, "/api/me/password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(
                                "{\"currentPassword\":\"%s\",\"newPassword\":\"brand-new-pass\"}".formatted(temporary)))
                .andExpect(status().isNoContent())
                .andReturn();
        Session afterChange = withTemporary.merge(changed);

        mvc.perform(getAs(afterChange, "/api/me/addresses")).andExpect(status().isOk());
        login(customer.mobile(), "brand-new-pass");
    }

    @Test
    void changePasswordChecksTheCurrentPassword() throws Exception {
        Session session = signupCustomer();

        mvc.perform(postAs(session, "/api/me/password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"not-it\",\"newPassword\":\"brand-new-pass\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fields.currentPassword").value("Current password is wrong"));
    }

    @Test
    void adminsCanAddAnotherAdminWhoMustChangeTheirPassword() throws Exception {
        Session admin = createAdminAndLogin();
        String mobile = randomMobile();

        String body = mvc.perform(postAs(admin, "/api/admin/admins")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fullName\":\"Second Admin\",\"mobile\":\"%s\"}".formatted(mobile)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        String temporary = body.replaceAll(".*\"temporaryPassword\":\"([^\"]+)\".*", "$1");

        Session second = login(mobile, temporary);
        mvc.perform(getAs(second, "/api/me"))
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.mustChangePassword").value(true))
                .andExpect(jsonPath("$.customer").doesNotExist());
    }
}
