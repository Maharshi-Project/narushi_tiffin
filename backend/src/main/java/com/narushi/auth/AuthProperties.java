package com.narushi.auth;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Token and cookie settings (ADR 0008).
 *
 * @param jwtSecret HMAC secret for access tokens; at least 32 bytes
 * @param cookieSecure false only for local plain-HTTP development
 * @param bootstrapAdmin first admin, created at startup only while no admin exists
 */
@ConfigurationProperties(prefix = "app.auth")
public record AuthProperties(
        String jwtSecret,
        Duration accessTokenTtl,
        Duration refreshTokenTtl,
        boolean cookieSecure,
        BootstrapAdmin bootstrapAdmin) {

    public AuthProperties {
        if (jwtSecret == null || jwtSecret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("app.auth.jwt-secret (JWT_SECRET) must be at least 32 bytes");
        }
    }

    public record BootstrapAdmin(String mobile, String password, String fullName) {

        boolean isConfigured() {
            return mobile != null && !mobile.isBlank() && password != null && !password.isBlank();
        }
    }
}
