package com.narushi;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.narushi.auth.Role;
import com.narushi.auth.User;
import com.narushi.auth.UserRepository;
import com.narushi.common.MobileNumber;
import jakarta.servlet.http.Cookie;
import java.util.Arrays;
import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

/**
 * Base for tests against the real API and a PostgreSQL container. The context and container are shared, so tests use
 * fresh random mobile numbers instead of cleaning the database.
 */
@Import({TestcontainersConfiguration.class, TestClockConfiguration.class})
@SpringBootTest(
        properties = {
            "app.auth.jwt-secret=integration-test-secret-at-least-32-bytes-long",
            "app.auth.cookie-secure=false"
        })
@AutoConfigureMockMvc
public abstract class IntegrationTest {

    protected static final String PASSWORD = "tiffin-pass-1";

    @Autowired
    protected MockMvc mvc;

    @Autowired
    protected UserRepository users;

    @Autowired
    protected PasswordEncoder passwordEncoder;

    /** Set it to test deadlines; it goes back to real time after each test. */
    @Autowired
    protected TestClock testClock;

    @org.junit.jupiter.api.AfterEach
    void resetTestClock() {
        testClock.reset();
    }

    /** A logged-in browser: the cookies it holds after its last response. */
    protected record Session(Cookie[] cookies, String mobile) {

        public Session merge(MvcResult result) {
            Cookie[] updated = Arrays.copyOf(cookies, cookies.length);
            for (Cookie fresh : result.getResponse().getCookies()) {
                updated = Arrays.stream(updated)
                        .filter(c -> !c.getName().equals(fresh.getName()))
                        .toArray(Cookie[]::new);
                if (fresh.getMaxAge() != 0) {
                    updated = append(updated, fresh);
                }
            }
            return new Session(updated, mobile);
        }

        private static Cookie[] append(Cookie[] cookies, Cookie cookie) {
            Cookie[] out = Arrays.copyOf(cookies, cookies.length + 1);
            out[cookies.length] = cookie;
            return out;
        }

        public Cookie cookie(String name) {
            return Arrays.stream(cookies)
                    .filter(c -> c.getName().equals(name))
                    .findFirst()
                    .orElse(null);
        }
    }

    protected static String randomMobile() {
        return "9" + String.format("%09d", ThreadLocalRandom.current().nextInt(1_000_000_000));
    }

    protected static String signupJson(String mobile, String pincode) {
        return """
                {"fullName":"Asha Patel","mobile":"%s","password":"%s",
                 "address":{"houseNumber":"B-402","buildingOrSociety":"Shivalik Heights",
                            "locality":"Satellite","cityArea":"West Ahmedabad","pincode":"%s"}}
                """.formatted(mobile, PASSWORD, pincode);
    }

    protected Session signupCustomer() throws Exception {
        return signupCustomer("380015");
    }

    protected Session signupCustomer(String pincode) throws Exception {
        String mobile = randomMobile();
        MvcResult result = mvc.perform(post("/api/auth/signup")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(signupJson(mobile, pincode)))
                .andExpect(status().isCreated())
                .andReturn();
        return new Session(new Cookie[0], "+91" + mobile).merge(result);
    }

    protected Session createAdminAndLogin() throws Exception {
        String mobile = randomMobile();
        users.save(new User("+91" + mobile, "Test Admin", passwordEncoder.encode(PASSWORD), Role.ADMIN, false));
        return login(mobile, PASSWORD);
    }

    protected Session login(String mobile, String password) throws Exception {
        MvcResult result = mvc.perform(post("/api/auth/login")
                        .with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"mobile\":\"%s\",\"password\":\"%s\"}".formatted(mobile, password)))
                .andExpect(status().isNoContent())
                .andReturn();
        return new Session(new Cookie[0], MobileNumber.normalise(mobile)).merge(result);
    }

    protected UUID userId(Session session) {
        return users.findByMobile(session.mobile()).orElseThrow().getId();
    }

    protected static MockHttpServletRequestBuilder getAs(Session session, String url, Object... vars) {
        return get(url, vars).cookie(session.cookies());
    }

    protected static MockHttpServletRequestBuilder postAs(Session session, String url, Object... vars) {
        return post(url, vars).cookie(session.cookies()).with(csrf());
    }

    protected static MockHttpServletRequestBuilder postJson(Session session, String url, String json, Object... vars) {
        return postAs(session, url, vars)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json);
    }

    protected static MockHttpServletRequestBuilder putJson(Session session, String url, String json, Object... vars) {
        return put(url, vars)
                .cookie(session.cookies())
                .with(csrf())
                .contentType(MediaType.APPLICATION_JSON)
                .content(json);
    }

    /** A name no other test has used, for tables with unique names. */
    protected static String unique(String name) {
        return name + " " + UUID.randomUUID().toString().substring(0, 8);
    }
}
