package com.narushi.customer;

import com.narushi.customer.CustomerViews.AdminCustomerView;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Customer approval for admins (BUSINESS_RULES §2). */
@RestController
@RequestMapping("/api/admin/customers")
class AdminCustomerController {

    private final CustomerService service;

    AdminCustomerController(CustomerService service) {
        this.service = service;
    }

    @GetMapping
    List<AdminCustomerView> list(@RequestParam(defaultValue = "PENDING") ApprovalStatus status) {
        return service.listForAdmin(status);
    }

    record DecisionNote(@Size(max = 500) String note) {}

    @PostMapping("/{customerId}/approve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void approve(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID customerId) {
        service.approve(customerId, adminId(jwt));
    }

    @PostMapping("/{customerId}/reject")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void reject(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID customerId,
            @RequestBody(required = false) DecisionNote body) {
        service.reject(customerId, adminId(jwt), body == null ? null : body.note());
    }

    @PostMapping("/{customerId}/block")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void block(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID customerId,
            @RequestBody(required = false) DecisionNote body) {
        service.block(customerId, adminId(jwt), body == null ? null : body.note());
    }

    private static UUID adminId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
