package com.narushi.settings;

import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/admin/settings")
class AdminSettingsController {

    private final SettingsService service;

    AdminSettingsController(SettingsService service) {
        this.service = service;
    }

    /** Times as {@code HH:mm} so the admin form can show them as they were typed. */
    record SettingsView(
            String defaultDeadlineTime,
            String defaultClosingTime,
            BigDecimal standardHalfPrice,
            BigDecimal standardFullPrice,
            String confirmedByText,
            String whatsappNumber) {

        static SettingsView of(BusinessSettings s) {
            return new SettingsView(
                    s.defaultDeadlineTime().toString(),
                    s.defaultClosingTime().toString(),
                    s.standardHalfPrice(),
                    s.standardFullPrice(),
                    s.confirmedByText(),
                    s.whatsappNumber());
        }
    }

    @GetMapping
    SettingsView get() {
        return SettingsView.of(service.current());
    }

    @PutMapping
    SettingsView update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody SettingsRequest request) {
        return SettingsView.of(service.update(request, UUID.fromString(jwt.getSubject())));
    }
}
