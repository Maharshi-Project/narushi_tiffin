package com.narushi.customer;

import com.narushi.auth.AuthSessions;
import com.narushi.auth.User;
import com.narushi.customer.CustomerViews.AddressView;
import com.narushi.customer.CustomerViews.MeView;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Signup, the signed-in person's own account, and their delivery addresses. */
@RestController
class CustomerController {

    private final CustomerService service;
    private final AuthSessions sessions;

    CustomerController(CustomerService service, AuthSessions sessions) {
        this.service = service;
        this.sessions = sessions;
    }

    /** Creates a pending customer and logs them in, so they can see their approval status straight away. */
    @PostMapping("/api/auth/signup")
    ResponseEntity<Void> signup(@Valid @RequestBody SignupRequest request, HttpServletResponse response) {
        User user = service.register(request);
        sessions.start(user, response);
        return ResponseEntity.status(HttpStatus.CREATED).build();
    }

    @GetMapping("/api/me")
    MeView me(@AuthenticationPrincipal Jwt jwt) {
        return service.me(userId(jwt));
    }

    @GetMapping("/api/me/addresses")
    List<AddressView> addresses(@AuthenticationPrincipal Jwt jwt) {
        return service.addresses(userId(jwt));
    }

    @PostMapping("/api/me/addresses")
    @ResponseStatus(HttpStatus.CREATED)
    AddressView addAddress(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AddressFields fields) {
        return service.addAddress(userId(jwt), fields);
    }

    @PutMapping("/api/me/addresses/{addressId}")
    AddressView updateAddress(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID addressId, @Valid @RequestBody AddressFields fields) {
        return service.updateAddress(userId(jwt), addressId, fields);
    }

    @PostMapping("/api/me/addresses/{addressId}/default")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void makeDefault(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID addressId) {
        service.makeDefault(userId(jwt), addressId);
    }

    @DeleteMapping("/api/me/addresses/{addressId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void archiveAddress(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID addressId) {
        service.archiveAddress(userId(jwt), addressId);
    }

    private static UUID userId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
