package com.narushi.auth;

import com.narushi.common.ApiException;
import com.narushi.common.MobileNumber;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Admin actions on logins: temporary passwords and extra admin accounts (ADR 0006). */
@RestController
class AdminUserController {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokens;

    AdminUserController(UserRepository users, PasswordEncoder passwordEncoder, TokenService tokens) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.tokens = tokens;
    }

    record TemporaryPasswordResponse(UUID userId, String temporaryPassword) {}

    /** Issues a temporary password the admin sends on WhatsApp; the user must replace it at next login. */
    @PostMapping("/api/admin/users/{userId}/reset-password")
    @Transactional
    TemporaryPasswordResponse resetPassword(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID userId) {
        if (userId.toString().equals(jwt.getSubject())) {
            throw ApiException.conflict("CANNOT_RESET_SELF", "Change your own password from your account instead");
        }
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        String temporary = Passwords.temporary();
        user.resetToTemporaryPassword(passwordEncoder.encode(temporary));
        tokens.revokeAllRefreshTokens(user.getId());
        return new TemporaryPasswordResponse(user.getId(), temporary);
    }

    record CreateAdminRequest(
            @NotBlank(message = "Enter a name") @Size(max = 120)
            String fullName,

            @NotBlank(message = "Enter a mobile number") String mobile) {}

    @PostMapping("/api/admin/admins")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    TemporaryPasswordResponse createAdmin(@Valid @RequestBody CreateAdminRequest request) {
        String mobile = MobileNumber.fromField("mobile", request.mobile());
        if (users.existsByMobile(mobile)) {
            throw ApiException.conflict("MOBILE_TAKEN", "This mobile number already has an account");
        }
        String temporary = Passwords.temporary();
        User admin =
                users.save(new User(mobile, request.fullName(), passwordEncoder.encode(temporary), Role.ADMIN, true));
        return new TemporaryPasswordResponse(admin.getId(), temporary);
    }
}
