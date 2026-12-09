package com.narushi.menu;

import com.narushi.common.ApiException;
import com.narushi.common.BusinessClock;
import com.narushi.menu.MenuViews.AdminMenuView;
import com.narushi.menu.MenuViews.MenuSummary;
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
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** The admin's menu builder. Dates are ISO {@code yyyy-MM-dd}. */
@RestController
@RequestMapping("/api/admin/menus")
class AdminMenuController {

    private final MenuService service;
    private final BusinessClock clock;

    AdminMenuController(MenuService service, BusinessClock clock) {
        this.service = service;
        this.clock = clock;
    }

    /** Menus that exist in a date range (default: today and the next 13 days). */
    @GetMapping
    List<MenuSummary> list(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(defaultValue = "" + MenuService.PLANNING_DAYS) int days) {
        if (days < 1 || days > 62) {
            throw ApiException.badRequest("INVALID_RANGE", "Ask for between 1 and 62 days");
        }
        return service.adminList(from == null ? clock.today() : from, days);
    }

    @GetMapping("/{date}")
    AdminMenuView get(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.adminView(date);
    }

    @PutMapping("/{date}")
    AdminMenuView save(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody MenuRequest request) {
        return service.save(date, request, UUID.fromString(jwt.getSubject()));
    }

    @PostMapping("/{date}/publish")
    AdminMenuView publish(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.publish(date);
    }

    @PostMapping("/{date}/close-ordering")
    AdminMenuView closeOrdering(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.closeOrdering(date);
    }
}
