package com.narushi.report;

import com.narushi.billing.BillViews.BillingSnapshot;
import com.narushi.billing.BillingService;
import com.narushi.catalogue.CatalogueService;
import com.narushi.catalogue.ItemKind;
import com.narushi.common.BusinessClock;
import com.narushi.customer.CustomerService;
import com.narushi.customer.CustomerService.CustomerCounts;
import com.narushi.delivery.DeliveryAreaService;
import com.narushi.menu.MenuService;
import com.narushi.menu.MenuService.MenuDay;
import com.narushi.order.AdminOrderService;
import com.narushi.order.AdminOrderService.OrdersToday;
import com.narushi.order.AdminOrderService.UndeliveredDay;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The admin's landing page: a few numbers to act on. Order, kitchen and billing figures join it as those milestones
 * land (UI_UX_AND_BRANDING §6).
 */
@RestController
class AdminDashboardController {

    /** Service days shown in the "menus this week" strip. */
    private static final int SERVICE_DAYS = 6;

    private final CustomerService customers;
    private final MenuService menus;
    private final CatalogueService catalogue;
    private final DeliveryAreaService deliveryAreas;
    private final AdminOrderService orders;
    private final BillingService billing;
    private final BusinessClock clock;

    AdminDashboardController(
            CustomerService customers,
            MenuService menus,
            CatalogueService catalogue,
            DeliveryAreaService deliveryAreas,
            AdminOrderService orders,
            BillingService billing,
            BusinessClock clock) {
        this.customers = customers;
        this.menus = menus;
        this.catalogue = catalogue;
        this.deliveryAreas = deliveryAreas;
        this.orders = orders;
        this.billing = billing;
        this.clock = clock;
    }

    record CatalogueCounts(long dishes, long bases, long extras) {}

    record Dashboard(
            LocalDate today,
            OrdersToday orders,
            List<UndeliveredDay> undelivered,
            BillingSnapshot billing,
            CustomerCounts customers,
            List<MenuDay> menuDays,
            CatalogueCounts catalogue,
            long activeDeliveryAreas) {}

    @GetMapping("/api/admin/dashboard")
    Dashboard dashboard() {
        Map<ItemKind, Long> items = catalogue.activeCounts();
        return new Dashboard(
                clock.today(),
                orders.today(),
                orders.undeliveredDays(),
                billing.snapshot(),
                customers.counts(),
                menus.serviceDays(SERVICE_DAYS),
                new CatalogueCounts(
                        items.get(ItemKind.SABJI) + items.get(ItemKind.DAL),
                        items.get(ItemKind.BREAD) + items.get(ItemKind.RICE),
                        items.get(ItemKind.EXTRA)),
                deliveryAreas.activeCount());
    }
}
