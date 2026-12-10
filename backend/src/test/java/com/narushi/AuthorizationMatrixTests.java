package com.narushi;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

/**
 * Release checklist "backend authorization tested for every protected endpoint": every handler of the application is
 * called as a guest, an approved customer and an admin, and the security layer must answer as the access rules say.
 * A new endpoint fails this test until it is put in one of the groups below, so nobody adds one without deciding who
 * may call it.
 */
class AuthorizationMatrixTests extends IntegrationTest {

    /** Reachable without logging in. */
    private static final List<String> PUBLIC = List.of(
            "/api/health",
            "/api/public/**",
            "/api/auth/signup",
            "/api/auth/login",
            "/api/auth/refresh",
            "/api/auth/logout",
            "/api/auth/csrf");

    /** Customers only: admins have no orders, bills or address book. */
    private static final List<String> CUSTOMER_ONLY = List.of(
            "/api/me/addresses",
            "/api/me/addresses/**",
            "/api/orders",
            "/api/orders/**",
            "/api/bills",
            "/api/bills/**");

    /** Anyone logged in, customer or admin. */
    private static final List<String> SIGNED_IN = List.of(
            "/api/me",
            "/api/me/password",
            "/api/notifications",
            "/api/notifications/**",
            "/api/payment-info",
            "/api/payment-info/**");

    private static final String ADMIN = "/api/admin/**";

    private static final Pattern VARIABLE = Pattern.compile("\\{([^}]+)}");
    private static final AntPathMatcher MATCHER = new AntPathMatcher();

    @Autowired
    @Qualifier("requestMappingHandlerMapping")
    RequestMappingHandlerMapping handlers;

    record Endpoint(HttpMethod method, String pattern) {
        String path() {
            Matcher m = VARIABLE.matcher(pattern);
            StringBuilder out = new StringBuilder();
            while (m.find()) {
                // A date no menu uses, so an allowed admin call finds nothing to change.
                m.appendReplacement(
                        out,
                        m.group(1).equals("date")
                                ? "2001-01-01"
                                : UUID.randomUUID().toString());
            }
            m.appendTail(out);
            return out.toString();
        }

        @Override
        public String toString() {
            return method + " " + pattern;
        }
    }

    /** Every endpoint the application itself declares (framework endpoints such as /error are left out). */
    private List<Endpoint> endpoints() {
        List<Endpoint> result = new ArrayList<>();
        for (Map.Entry<RequestMappingInfo, org.springframework.web.method.HandlerMethod> e :
                handlers.getHandlerMethods().entrySet()) {
            if (!e.getValue().getBeanType().getPackageName().startsWith("com.narushi")) {
                continue;
            }
            Set<RequestMethod> methods = e.getKey().getMethodsCondition().getMethods();
            for (String pattern : e.getKey().getPatternValues()) {
                for (RequestMethod method : methods.isEmpty() ? Set.of(RequestMethod.GET) : methods) {
                    result.add(new Endpoint(method.asHttpMethod(), pattern));
                }
            }
        }
        return result;
    }

    private static boolean matches(List<String> patterns, String pattern) {
        return patterns.stream().anyMatch(p -> MATCHER.match(p, pattern));
    }

    private MvcResult call(Endpoint endpoint, Session who) throws Exception {
        MockHttpServletRequestBuilder builder = request(endpoint.method(), endpoint.path());
        if (endpoint.method() != HttpMethod.GET) {
            builder.with(csrf());
        }
        if (who != null) {
            builder.cookie(who.cookies());
        }
        return mvc.perform(builder).andReturn();
    }

    /** "UNAUTHENTICATED" or "FORBIDDEN" when the security layer refused the call, otherwise null. */
    private static String refusal(MvcResult result) throws Exception {
        int status = result.getResponse().getStatus();
        if (status != 401 && status != 403) {
            return null;
        }
        String body = result.getResponse().getContentAsString();
        String code = body.isBlank() ? "?" : JsonPath.read(body, "$.code");
        return Set.of("UNAUTHENTICATED", "FORBIDDEN", "CSRF_INVALID").contains(code) ? code : null;
    }

    @Test
    void everyEndpointAnswersEachRoleAsTheAccessRulesSay() throws Exception {
        Session customer = signupCustomer();
        mvc.perform(postAs(createAdminAndLogin(), "/api/admin/customers/{id}/approve", userId(customer)))
                .andExpect(status().isNoContent());
        Session admin = createAdminAndLogin();

        List<Endpoint> endpoints = endpoints();
        assertThat(endpoints).hasSizeGreaterThan(60);
        List<String> unclassified = new ArrayList<>();
        List<String> wrong = new ArrayList<>();
        Set<String> seen = new TreeSet<>();
        for (Endpoint e : endpoints) {
            seen.add(e.toString());
            String guest = refusal(call(e, null));
            if (matches(PUBLIC, e.pattern())) {
                expect(wrong, e, "guest", guest, null);
            } else if (MATCHER.match(ADMIN, e.pattern())) {
                expect(wrong, e, "guest", guest, "UNAUTHENTICATED");
                expect(wrong, e, "customer", refusal(call(e, customer)), "FORBIDDEN");
                expect(wrong, e, "admin", refusal(call(e, admin)), null);
            } else if (matches(CUSTOMER_ONLY, e.pattern())) {
                expect(wrong, e, "guest", guest, "UNAUTHENTICATED");
                expect(wrong, e, "admin", refusal(call(e, admin)), "FORBIDDEN");
                expect(wrong, e, "customer", refusal(call(e, customer)), null);
            } else if (matches(SIGNED_IN, e.pattern())) {
                expect(wrong, e, "guest", guest, "UNAUTHENTICATED");
                expect(wrong, e, "customer", refusal(call(e, customer)), null);
                expect(wrong, e, "admin", refusal(call(e, admin)), null);
            } else {
                unclassified.add(e.toString());
            }
        }
        assertThat(unclassified)
                .as("endpoints not yet in an access group of this test (decide who may call them)")
                .isEmpty();
        assertThat(wrong).as("security answers that break the access rules").isEmpty();
        // A sample of what must be in the matrix, so an empty or broken scan cannot pass.
        assertThat(seen)
                .contains(
                        "POST /api/orders",
                        "GET /api/bills/{billId}",
                        "POST /api/admin/payments",
                        "POST /api/admin/change-requests/{requestId}/approve",
                        "GET /api/public/menus/{date}",
                        "POST /api/notifications/{id}/read");
    }

    private static void expect(List<String> wrong, Endpoint e, String who, String actual, String expected) {
        if (!java.util.Objects.equals(actual, expected)) {
            wrong.add("%s as %s: expected %s, got %s"
                    .formatted(e, who, expected == null ? "allowed" : expected, actual == null ? "allowed" : actual));
        }
    }

    /**
     * ADR 0008: the access token is a cookie the browser sends by itself, so every state-changing request needs the CSRF
     * header as well, logged in or not. (The resource server would otherwise treat the cookie as a bearer token and
     * skip the check.)
     */
    @Test
    void stateChangingCallsWithoutTheCsrfTokenAreRefusedEvenWhenLoggedIn() throws Exception {
        Session admin = createAdminAndLogin();
        Session customer = signupCustomer();
        for (Endpoint e : endpoints()) {
            if (e.method() == HttpMethod.GET) {
                continue;
            }
            for (Session who : List.of(admin, customer)) {
                MvcResult result = mvc.perform(request(e.method(), e.path()).cookie(who.cookies()))
                        .andReturn();
                assertThat(result.getResponse().getStatus()).as(e.toString()).isEqualTo(403);
                assertThat(refusal(result)).as(e.toString()).isEqualTo("CSRF_INVALID");
            }
        }
    }

    @Test
    void actuatorHealthIsPublicButOtherActuatorEndpointsAreNot() throws Exception {
        mvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
        mvc.perform(get("/actuator/beans")).andExpect(status().isUnauthorized());
    }
}
