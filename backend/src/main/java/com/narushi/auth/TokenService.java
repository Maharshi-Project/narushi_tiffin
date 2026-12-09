package com.narushi.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Issues access JWTs and rotating, revocable refresh tokens (ADR 0008). */
@Service
class TokenService {

    static final String ROLE_CLAIM = "role";
    static final String PASSWORD_CHANGE_CLAIM = "pwd_change";

    private static final SecureRandom RANDOM = new SecureRandom();

    private final JwtEncoder jwtEncoder;
    private final RefreshTokenRepository refreshTokens;
    private final AuthProperties properties;
    private final Clock clock;

    TokenService(JwtEncoder jwtEncoder, RefreshTokenRepository refreshTokens, AuthProperties properties, Clock clock) {
        this.jwtEncoder = jwtEncoder;
        this.refreshTokens = refreshTokens;
        this.properties = properties;
        this.clock = clock;
    }

    String issueAccessToken(User user) {
        Instant now = clock.instant();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(user.getId().toString())
                .issuedAt(now)
                .expiresAt(now.plus(properties.accessTokenTtl()))
                .claim(ROLE_CLAIM, user.getRole().name())
                .claim(PASSWORD_CHANGE_CLAIM, user.isMustChangePassword())
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    @Transactional
    String issueRefreshToken(User user) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        refreshTokens.save(
                new RefreshToken(user.getId(), hash(raw), clock.instant().plus(properties.refreshTokenTtl())));
        return raw;
    }

    /**
     * Consumes a refresh token and returns its user, revoking it so it can be used once. Presenting a token that was
     * already used revokes every refresh token of that user, since it may have been stolen.
     */
    @Transactional(noRollbackFor = InvalidRefreshToken.class)
    UUID consumeRefreshToken(String raw) {
        Instant now = clock.instant();
        RefreshToken token = refreshTokens.findByTokenHash(hash(raw)).orElseThrow(InvalidRefreshToken::new);
        if (token.getRevokedAt() != null) {
            refreshTokens.revokeAllForUser(token.getUserId(), now);
            throw new InvalidRefreshToken();
        }
        if (!token.isUsable(now)) {
            throw new InvalidRefreshToken();
        }
        token.revoke(now);
        return token.getUserId();
    }

    @Transactional
    void revokeRefreshToken(String raw) {
        Optional.ofNullable(raw)
                .flatMap(r -> refreshTokens.findByTokenHash(hash(r)))
                .ifPresent(token -> token.revoke(clock.instant()));
    }

    @Transactional
    void revokeAllRefreshTokens(UUID userId) {
        refreshTokens.revokeAllForUser(userId, clock.instant());
    }

    private static String hash(String raw) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    static class InvalidRefreshToken extends RuntimeException {}
}
