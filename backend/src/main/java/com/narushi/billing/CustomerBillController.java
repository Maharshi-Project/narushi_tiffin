package com.narushi.billing;

import com.narushi.billing.BillViews.BillDetail;
import com.narushi.billing.BillViews.CustomerBills;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** A customer's own weekly bills. Blocked customers can still see what they owe. */
@RestController
@RequestMapping("/api/bills")
class CustomerBillController {

    private final BillingService service;

    CustomerBillController(BillingService service) {
        this.service = service;
    }

    @GetMapping
    CustomerBills list(@AuthenticationPrincipal Jwt jwt) {
        return service.customerBills(UUID.fromString(jwt.getSubject()));
    }

    @GetMapping("/{billId}")
    BillDetail get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID billId) {
        return service.customerBill(UUID.fromString(jwt.getSubject()), billId);
    }
}
