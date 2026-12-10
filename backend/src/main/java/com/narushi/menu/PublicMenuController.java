package com.narushi.menu;

import com.narushi.menu.MenuViews.PublicMenuSummary;
import com.narushi.menu.MenuViews.PublicMenuView;
import java.time.LocalDate;
import java.util.List;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Published menus for everyone, signed in or not (BUSINESS_RULES §2, ARCHITECTURE §9). */
@RestController
@RequestMapping("/api/public/menus")
class PublicMenuController {

    private final MenuService service;

    PublicMenuController(MenuService service) {
        this.service = service;
    }

    @GetMapping
    List<PublicMenuSummary> upcoming() {
        return service.upcoming();
    }

    @GetMapping("/{date}")
    PublicMenuView menu(@PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return service.publicView(date);
    }
}
