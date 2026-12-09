package com.narushi.auth;

import static org.assertj.core.api.Assertions.assertThat;

import com.narushi.TestcontainersConfiguration;
import java.net.CookieManager;
import java.net.HttpCookie;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;

/**
 * The real browser flow over HTTP, with no MockMvc shortcuts: CSRF cookie → header, login cookies, and the cookie
 * attributes a phone browser will see (ADR 0008).
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {
            "app.auth.jwt-secret=integration-test-secret-at-least-32-bytes-long",
            "app.auth.cookie-secure=false"
        })
class BrowserSessionFlowTests {

    @LocalServerPort
    int port;

    private final CookieManager cookies = new CookieManager();
    private final HttpClient browser =
            HttpClient.newBuilder().cookieHandler(cookies).build();

    @Test
    void signupWithTheCsrfTokenFromItsCookieThenReadTheAccount() throws Exception {
        assertThat(send(get("/api/auth/csrf")).statusCode()).isEqualTo(204);
        HttpCookie xsrf = cookie("XSRF-TOKEN");
        assertThat(xsrf).isNotNull();
        assertThat(xsrf.isHttpOnly()).isFalse();

        String mobile = "9" + String.format("%09d", ThreadLocalRandom.current().nextInt(1_000_000_000));
        String body = """
                {"fullName":"Ravi Shah","mobile":"%s","password":"tiffin-pass-1",
                 "address":{"houseNumber":"12","buildingOrSociety":"Shanti Kunj","locality":"Vastrapur",
                            "cityArea":"West Ahmedabad","pincode":"380015"}}
                """.formatted(mobile);

        HttpResponse<String> withoutToken = send(post("/api/auth/signup", body));
        assertThat(withoutToken.statusCode()).isEqualTo(403);

        HttpResponse<String> signup = send(post("/api/auth/signup", body).header("X-XSRF-TOKEN", xsrf.getValue()));
        assertThat(signup.statusCode()).isEqualTo(201);

        List<String> setCookies = signup.headers().allValues("Set-Cookie");
        assertThat(setCookies)
                .anySatisfy(
                        c -> assertThat(c).startsWith("nt_access=").contains("HttpOnly", "SameSite=Lax", "Path=/api"));
        assertThat(setCookies)
                .anySatisfy(c -> assertThat(c).startsWith("nt_refresh=").contains("HttpOnly", "Path=/api/auth"));

        HttpResponse<String> me = send(get("/api/me"));
        assertThat(me.statusCode()).isEqualTo(200);
        assertThat(me.body()).contains("\"approvalStatus\":\"PENDING\"");
    }

    private HttpCookie cookie(String name) {
        return cookies.getCookieStore().getCookies().stream()
                .filter(c -> c.getName().equals(name))
                .findFirst()
                .orElse(null);
    }

    private HttpRequest.Builder get(String path) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .GET();
    }

    private HttpRequest.Builder post(String path, String json) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json));
    }

    private HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        return browser.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
