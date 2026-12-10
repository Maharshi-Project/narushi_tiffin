package com.narushi.auth;

import com.narushi.common.ApiException;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class AccountController {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokens;
    private final AuthSessions sessions;

    AccountController(
            UserRepository users, PasswordEncoder passwordEncoder, TokenService tokens, AuthSessions sessions) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokens = tokens;
        this.sessions = sessions;
    }

    record ChangePasswordRequest(
            @NotBlank(message = "Enter your current password")
            String currentPassword,

            @NotBlank @Size(min = Passwords.MIN_LENGTH, max = Passwords.MAX_LENGTH, message = "Use 8 to 72 characters")
            String newPassword) {}

    /** Sets a new password, signs out other devices, and issues fresh cookies for this one. */
    @PostMapping("/api/me/password")
    @Transactional
    ResponseEntity<Void> changePassword(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletResponse response) {
        User user = users.findById(UUID.fromString(jwt.getSubject())).orElseThrow(() -> ApiException.notFound("User"));
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw ApiException.invalidField("currentPassword", "Current password is wrong");
        }
        if (request.newPassword().equals(request.currentPassword())) {
            throw ApiException.invalidField("newPassword", "Choose a password different from the current one");
        }
        user.changePassword(passwordEncoder.encode(request.newPassword()));
        tokens.revokeAllRefreshTokens(user.getId());
        sessions.start(user, response);
        return ResponseEntity.status(HttpStatus.NO_CONTENT).build();
    }
}
