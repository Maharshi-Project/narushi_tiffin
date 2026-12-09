package com.narushi.billing;

import com.narushi.billing.BillRequests.AdjustmentInput;
import com.narushi.billing.BillRequests.FinaliseWeek;
import com.narushi.billing.BillRequests.PaymentInput;
import com.narushi.billing.BillViews.BillDetail;
import com.narushi.billing.BillViews.CustomerAccount;
import com.narushi.billing.BillViews.Debtor;
import com.narushi.billing.BillViews.FinaliseWeekResult;
import com.narushi.billing.BillViews.PaymentView;
import com.narushi.billing.BillViews.WeekBills;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Weekly bills, adjustments and recorded payments for admins. Dates are ISO {@code yyyy-MM-dd}. */
@RestController
class AdminBillingController {

    private final BillingService service;

    AdminBillingController(BillingService service) {
        this.service = service;
    }

    /** Bills of the week containing {@code week} (any day of it). */
    @GetMapping("/api/admin/bills")
    WeekBills week(@RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate week) {
        return service.week(week);
    }

    @GetMapping("/api/admin/bills/{billId}")
    BillDetail get(@PathVariable UUID billId) {
        return service.adminBill(billId);
    }

    @PostMapping("/api/admin/bills/{billId}/finalise")
    BillDetail finalise(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID billId) {
        return service.finalise(billId, admin(jwt));
    }

    @PostMapping("/api/admin/bills/finalise-week")
    FinaliseWeekResult finaliseWeek(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody FinaliseWeek body) {
        return service.finaliseWeek(body.weekStart(), admin(jwt));
    }

    @PostMapping("/api/admin/bills/{billId}/adjustments")
    @ResponseStatus(HttpStatus.CREATED)
    BillDetail addAdjustment(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID billId, @Valid @RequestBody AdjustmentInput body) {
        return service.addAdjustment(billId, body, admin(jwt));
    }

    @GetMapping("/api/admin/payments")
    List<PaymentView> recentPayments() {
        return service.recentPayments();
    }

    @PostMapping("/api/admin/payments")
    @ResponseStatus(HttpStatus.CREATED)
    PaymentView recordPayment(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PaymentInput body) {
        return service.recordPayment(body, admin(jwt));
    }

    /** Customers who owe money, most overdue first. */
    @GetMapping("/api/admin/debtors")
    List<Debtor> debtors() {
        return service.debtors();
    }

    @GetMapping("/api/admin/customers/{customerId}/account")
    CustomerAccount account(@PathVariable UUID customerId) {
        return service.account(customerId);
    }

    private static UUID admin(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
