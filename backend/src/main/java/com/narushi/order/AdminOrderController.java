package com.narushi.order;

import com.narushi.order.OrderRequests.CancelInput;
import com.narushi.order.OrderRequests.CancelMany;
import com.narushi.order.OrderRequests.Confirm;
import com.narushi.order.OrderRequests.ConfirmAll;
import com.narushi.order.OrderRequests.DeliverMany;
import com.narushi.order.OrderRequests.Reason;
import com.narushi.order.OrderViews.AdminChangeRequestView;
import com.narushi.order.OrderViews.AdminOrderView;
import com.narushi.order.OrderViews.CancelResult;
import com.narushi.order.OrderViews.ConfirmAllPreview;
import com.narushi.order.OrderViews.ConfirmAllResult;
import com.narushi.order.OrderViews.DeliverResult;
import com.narushi.order.OrderViews.KitchenSummary;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Orders, change requests and the kitchen summary for admins. Dates are ISO {@code yyyy-MM-dd}. */
@RestController
class AdminOrderController {

    private final AdminOrderService service;

    AdminOrderController(AdminOrderService service) {
        this.service = service;
    }

    /** {@code status} may repeat or be comma-separated, e.g. {@code PLACED,LATE_PLACED}. */
    @GetMapping("/api/admin/orders")
    List<AdminOrderView> list(
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) List<OrderStatus> status,
            @RequestParam(required = false) String pincode,
            @RequestParam(required = false) UUID menuItemId) {
        return service.list(date, status, pincode, menuItemId);
    }

    @GetMapping("/api/admin/orders/{orderId}")
    AdminOrderView get(@PathVariable UUID orderId) {
        return service.get(orderId);
    }

    @PostMapping("/api/admin/orders/{orderId}/confirm")
    AdminOrderView confirm(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID orderId,
            @Valid @RequestBody(required = false) Confirm body) {
        return service.confirm(orderId, admin(jwt), body == null ? null : body.prices());
    }

    @PostMapping("/api/admin/orders/{orderId}/reject")
    AdminOrderView reject(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID orderId,
            @Valid @RequestBody(required = false) Reason body) {
        return service.reject(orderId, admin(jwt), body == null ? null : body.reason());
    }

    @PostMapping("/api/admin/orders/{orderId}/deliver")
    AdminOrderView deliver(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID orderId) {
        return service.deliver(orderId, admin(jwt));
    }

    @PostMapping("/api/admin/orders/{orderId}/cancel")
    AdminOrderView cancel(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID orderId, @Valid @RequestBody CancelInput body) {
        return service.cancel(orderId, admin(jwt), body.reason());
    }

    /** Marks the listed confirmed orders of this menu delivered (one pincode, or all). */
    @PostMapping("/api/admin/menus/{date}/deliver")
    DeliverResult deliverMany(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody DeliverMany body) {
        return new DeliverResult(service.deliverMany(date, admin(jwt), body.orderIds()));
    }

    /** Cancels the listed confirmed orders of this menu with one reason; other orders are ignored. */
    @PostMapping("/api/admin/menus/{date}/cancel")
    CancelResult cancelMany(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody CancelMany body) {
        return new CancelResult(service.cancelMany(date, admin(jwt), body.orderIds(), body.reason()));
    }

    @GetMapping("/api/admin/menus/{date}/confirm-all")
    ConfirmAllPreview confirmAllPreview(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.confirmAllPreview(date);
    }

    @PostMapping("/api/admin/menus/{date}/confirm-all")
    ConfirmAllResult confirmAll(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody ConfirmAll body) {
        return new ConfirmAllResult(service.confirmAll(date, admin(jwt), body.orderIds()));
    }

    @GetMapping("/api/admin/menus/{date}/kitchen-summary")
    KitchenSummary kitchenSummary(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.kitchenSummary(date);
    }

    @GetMapping("/api/admin/change-requests")
    List<AdminChangeRequestView> changeRequests() {
        return service.pendingChangeRequests();
    }

    @PostMapping("/api/admin/change-requests/{requestId}/approve")
    AdminOrderView approve(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID requestId,
            @Valid @RequestBody(required = false) Reason body) {
        return service.decideChange(requestId, true, admin(jwt), body == null ? null : body.reason());
    }

    @PostMapping("/api/admin/change-requests/{requestId}/reject")
    AdminOrderView rejectChange(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID requestId,
            @Valid @RequestBody(required = false) Reason body) {
        return service.decideChange(requestId, false, admin(jwt), body == null ? null : body.reason());
    }

    private static UUID admin(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
