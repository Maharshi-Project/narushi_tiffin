package com.narushi.auth;

import com.narushi.common.ApiException;
import com.narushi.common.MobileNumber;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
class AuthController {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final AuthSessions sessions;
    private final TokenService tokens;
    private final AuthCookies cookies;
    private final String unknownUserHash;

    AuthController(
            UserRepository users,
            PasswordEncoder passwordEncoder,
            AuthSessions sessions,
            TokenService tokens,
            AuthCookies cookies) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.sessions = sessions;
        this.tokens = tokens;
        this.cookies = cookies;
        this.unknownUserHash = passwordEncoder.encode("timing-equaliser-for-unknown-users");
    }

    /** Makes sure the browser holds a CSRF token cookie before its first state-changing request. */
    @GetMapping("/csrf")
    ResponseEntity<Void> csrf(CsrfToken token) {
        token.getToken(); // reading the deferred token makes Spring Security write the XSRF-TOKEN cookie
        return ResponseEntity.noContent().build();
    }

    record LoginRequest(@NotBlank String mobile, @NotBlank String password) {}

    @PostMapping("/login")
    ResponseEntity<Void> login(@Valid @RequestBody LoginRequest request, HttpServletResponse response) {
        User user = findByMobile(request.mobile()).orElse(null);
        String hash = user == null ? unknownUserHash : user.getPasswordHash();
        boolean passwordMatches = passwordEncoder.matches(request.password(), hash);
        if (user == null || !passwordMatches || !user.isEnabled()) {
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Mobile number or password is wrong");
        }
        sessions.start(user, response);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/refresh")
    ResponseEntity<Void> refresh(HttpServletRequest request, HttpServletResponse response) {
        try {
            String raw =
                    AuthCookies.read(request, AuthCookies.REFRESH).orElseThrow(TokenService.InvalidRefreshToken::new);
            User user = users.findById(tokens.consumeRefreshToken(raw))
                    .filter(User::isEnabled)
                    .orElseThrow(TokenService.InvalidRefreshToken::new);
            sessions.start(user, response);
            return ResponseEntity.noContent().build();
        } catch (TokenService.InvalidRefreshToken e) {
            cookies.clear(response);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "SESSION_EXPIRED", "Please log in again");
        }
    }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(HttpServletRequest request, HttpServletResponse response) {
        tokens.revokeRefreshToken(AuthCookies.read(request, AuthCookies.REFRESH).orElse(null));
        cookies.clear(response);
        return ResponseEntity.noContent().build();
    }

    private java.util.Optional<User> findByMobile(String input) {
        try {
            return users.findByMobile(MobileNumber.normalise(input));
        } catch (IllegalArgumentException e) {
            return java.util.Optional.empty();
        }
    }
}
