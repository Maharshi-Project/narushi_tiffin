package com.narushi.customer;

import com.narushi.customer.CustomerViews.AdminCustomerView;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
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

    record BulkApprove(
            @NotEmpty(message = "Choose at least one customer") @Size(max = 500)
            List<@NotNull UUID> customerIds) {}

    record BulkBlock(
            @NotEmpty(message = "Choose at least one customer") @Size(max = 500)
            List<@NotNull UUID> customerIds,

            @Size(max = 500, message = "Use at most 500 characters")
            String note) {}

    record ApproveResult(int approved) {}

    record BlockResult(int blocked) {}

    /** Approves the listed customers who are waiting for approval; others are skipped. */
    @PostMapping("/approve")
    ApproveResult approveMany(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody BulkApprove body) {
        return new ApproveResult(service.approveMany(body.customerIds(), adminId(jwt)));
    }

    /** Blocks the listed customers who are approved; others are skipped. */
    @PostMapping("/block")
    BlockResult blockMany(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody BulkBlock body) {
        return new BlockResult(service.blockMany(body.customerIds(), adminId(jwt), body.note()));
    }

    private static UUID adminId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
