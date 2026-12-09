package com.narushi.order;

import com.narushi.order.OrderRequests.ChangeRequestInput;
import com.narushi.order.OrderRequests.PlaceOrder;
import com.narushi.order.OrderViews.OrderView;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** A customer's own orders. */
@RestController
@RequestMapping("/api/orders")
class CustomerOrderController {

    private final CustomerOrderService service;

    CustomerOrderController(CustomerOrderService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    OrderView place(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PlaceOrder request) {
        return service.place(id(jwt), request);
    }

    @GetMapping
    List<OrderView> list(@AuthenticationPrincipal Jwt jwt) {
        return service.list(id(jwt));
    }

    @GetMapping("/{orderId}")
    OrderView get(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID orderId) {
        return service.get(id(jwt), orderId);
    }

    @PutMapping("/{orderId}")
    OrderView edit(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID orderId, @Valid @RequestBody OrderDraft draft) {
        return service.edit(id(jwt), orderId, draft);
    }

    @PostMapping("/{orderId}/cancel")
    OrderView cancel(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID orderId) {
        return service.cancel(id(jwt), orderId);
    }

    @PostMapping("/{orderId}/change-requests")
    @ResponseStatus(HttpStatus.CREATED)
    OrderView requestChange(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID orderId,
            @Valid @RequestBody ChangeRequestInput input) {
        return service.requestChange(id(jwt), orderId, input);
    }

    private static UUID id(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
