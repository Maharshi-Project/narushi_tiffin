package com.narushi.menu;

import com.narushi.catalogue.CatalogueItemView;
import com.narushi.catalogue.CatalogueService;
import com.narushi.catalogue.ItemKind;
import com.narushi.common.ApiException;
import com.narushi.common.BusinessClock;
import com.narushi.menu.MenuViews.AdminMenuItemView;
import com.narushi.menu.MenuViews.AdminMenuView;
import com.narushi.menu.MenuViews.MenuSummary;
import com.narushi.menu.MenuViews.PublicBase;
import com.narushi.menu.MenuViews.PublicDish;
import com.narushi.menu.MenuViews.PublicExtra;
import com.narushi.menu.MenuViews.PublicMenuSummary;
import com.narushi.menu.MenuViews.PublicMenuView;
import com.narushi.menu.MenuViews.StandardPrices;
import com.narushi.settings.BusinessSettings;
import com.narushi.settings.SettingsService;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Builds, publishes and shows daily menus (BUSINESS_RULES §1, §3, §8). */
@Service
public class MenuService {

    /** How far ahead the public date picker and the admin's planning list look. */
    static final int PLANNING_DAYS = 14;

    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

    private final MenuRepository menus;
    private final CatalogueService catalogue;
    private final SettingsService settings;
    private final MenuUsage usage;
    private final BusinessClock clock;

    @jakarta.persistence.PersistenceContext
    private jakarta.persistence.EntityManager entityManager;

    MenuService(
            MenuRepository menus,
            CatalogueService catalogue,
            SettingsService settings,
            MenuUsage usage,
            BusinessClock clock) {
        this.menus = menus;
        this.catalogue = catalogue;
        this.settings = settings;
        this.usage = usage;
        this.clock = clock;
    }

    // --- Admin ---------------------------------------------------------------------------------------------------

    @Transactional(readOnly = true)
    List<MenuSummary> adminList(LocalDate from, int days) {
        Instant now = clock.now().toInstant();
        return menus.findByMenuDateBetweenOrderByMenuDateAsc(from, from.plusDays(days - 1L)).stream()
                .map(m -> new MenuSummary(
                        m.getMenuDate(),
                        m.getStatus(),
                        m.getItems().size(),
                        localTime(m.getDeadlineAt()),
                        localTime(m.getClosingAt()),
                        m.orderingState(now)))
                .toList();
    }

    @Transactional(readOnly = true)
    AdminMenuView adminView(LocalDate date) {
        return adminView(menu(date));
    }

    /** Creates the menu for {@code date} as a draft, or updates it (draft or published). */
    @Transactional
    AdminMenuView save(LocalDate date, MenuRequest request, UUID adminId) {
        requireNotPast(date);
        Menu menu = menus.findByMenuDate(date).orElseGet(() -> newMenu(date, adminId));

        Instant deadline = request.deadlineTime() == null ? menu.getDeadlineAt() : at(date, request.deadlineTime());
        Instant closing = request.closingTime() == null ? menu.getClosingAt() : at(date, request.closingTime());
        menu.setTimes(deadline, closing);
        menu.setLateOrdersEnabled(request.lateOrdersEnabled());
        menu.setTiffinLimit(request.tiffinLimit());
        replaceItems(menu, request.items());

        return adminView(menus.save(menu));
    }

    @Transactional
    AdminMenuView publish(LocalDate date) {
        requireNotPast(date);
        Menu menu = menu(date);
        Map<UUID, CatalogueItemView> items = catalogueItems(menu);
        boolean hasDish = menu.getItems().stream()
                .anyMatch(i -> i.isAvailable()
                        && items.get(i.getCatalogueItemId()).kind().isDish());
        // Every tiffin starts with a sabji or dal + a bread (BUSINESS_RULES §3, §4); rice alone cannot make a Half.
        boolean hasBread = menu.getItems().stream()
                .anyMatch(i ->
                        i.isAvailable() && items.get(i.getCatalogueItemId()).kind() == ItemKind.BREAD);
        if (!hasDish || !hasBread) {
            throw ApiException.conflict(
                    "MENU_INCOMPLETE", "Add at least one available sabji or dal and one bread before publishing");
        }
        menu.publish(clock.now().toInstant());
        return adminView(menu, items);
    }

    @Transactional
    AdminMenuView closeOrdering(LocalDate date) {
        Menu menu = menu(date);
        menu.closeOrdering(clock.now().toInstant());
        return adminView(menu);
    }

    private Menu newMenu(LocalDate date, UUID adminId) {
        BusinessSettings defaults = settings.current();
        return new Menu(
                date, at(date, defaults.defaultDeadlineTime()), at(date, defaults.defaultClosingTime()), adminId);
    }

    /**
     * Makes the menu's items match the request: keeps and updates items already on it, adds new ones (which must be
     * switched on in the catalogue) and removes the rest.
     */
    private void replaceItems(Menu menu, List<MenuRequest.Item> requested) {
        Set<UUID> seen = new HashSet<>();
        for (MenuRequest.Item item : requested) {
            if (!seen.add(item.catalogueItemId())) {
                throw ApiException.invalidField("items", "Each catalogue item can be on a menu only once");
            }
        }
        Map<UUID, CatalogueItemView> catalogueItems = catalogue.findAll(seen);
        Map<UUID, MenuItem> existing =
                menu.getItems().stream().collect(Collectors.toMap(MenuItem::getCatalogueItemId, Function.identity()));

        List<MenuItem> result = new ArrayList<>();
        for (int i = 0; i < requested.size(); i++) {
            MenuRequest.Item item = requested.get(i);
            CatalogueItemView catalogueItem = catalogueItems.get(item.catalogueItemId());
            if (catalogueItem == null) {
                throw ApiException.invalidField("items[%d]".formatted(i), "This catalogue item does not exist");
            }
            if (item.itemLimit() != null && catalogueItem.kind().isBase()) {
                throw ApiException.invalidField(
                        "items[%d].itemLimit".formatted(i), "Limits apply to dishes and extras, not breads or rice");
            }
            MenuItem menuItem = existing.get(item.catalogueItemId());
            if (menuItem == null) {
                if (!catalogueItem.active()) {
                    throw ApiException.invalidField(
                            "items[%d]".formatted(i), catalogueItem.name() + " is switched off in the catalogue");
                }
                menuItem = new MenuItem(menu, item.catalogueItemId());
            }
            menuItem.update(item.itemLimit(), item.available(), i);
            result.add(menuItem);
        }
        if (menu.getId() != null) {
            Set<UUID> inUse = usage.itemsInUse(menu.getId());
            for (MenuItem item : menu.getItems()) {
                if (!result.contains(item) && inUse.contains(item.getId())) {
                    String name = catalogue
                            .findAll(List.of(item.getCatalogueItemId()))
                            .get(item.getCatalogueItemId())
                            .name();
                    throw ApiException.conflict(
                            "ITEM_IN_USE",
                            name + " is in orders already. Switch it off for the day instead of removing it.");
                }
            }
        }
        menu.getItems().retainAll(result);
        result.stream().filter(i -> !menu.getItems().contains(i)).forEach(menu.getItems()::add);
        menu.getItems().sort(Comparator.comparingInt(MenuItem::getSortOrder));
    }

    private AdminMenuView adminView(Menu menu) {
        return adminView(menu, catalogueItems(menu));
    }

    private AdminMenuView adminView(Menu menu, Map<UUID, CatalogueItemView> catalogueItems) {
        Set<UUID> inUse = menu.getId() == null ? Set.of() : usage.itemsInUse(menu.getId());
        Map<UUID, Integer> held = menu.getId() == null ? Map.of() : usage.heldByItem(menu.getId());
        List<AdminMenuItemView> items = menu.getItems().stream()
                .map(i -> {
                    CatalogueItemView c = catalogueItems.get(i.getCatalogueItemId());
                    return new AdminMenuItemView(
                            i.getId(),
                            c.id(),
                            c.kind(),
                            c.name(),
                            c.description(),
                            c.setSize(),
                            c.price(),
                            c.active(),
                            i.getItemLimit(),
                            i.isAvailable(),
                            inUse.contains(i.getId()),
                            held.getOrDefault(i.getId(), 0));
                })
                .toList();
        return new AdminMenuView(
                menu.getMenuDate(),
                menu.getStatus(),
                localTime(menu.getDeadlineAt()),
                localTime(menu.getClosingAt()),
                menu.getDeadlineAt(),
                menu.getClosingAt(),
                menu.isLateOrdersEnabled(),
                menu.getTiffinLimit(),
                menu.getId() == null ? 0 : usage.heldTiffins(menu.getId()),
                menu.getPublishedAt(),
                menu.orderingState(clock.now().toInstant()),
                !menu.getMenuDate().isBefore(clock.today()),
                items);
    }

    /** One service day for the dashboard: its menu, or {@code null} status when none exists yet. */
    public record MenuDay(LocalDate date, MenuStatus status, OrderingState orderingState, int itemCount) {}

    /**
     * Today and the following service days (Sundays skipped: BUSINESS_RULES §10), with each day's menu status, for
     * the admin dashboard.
     */
    @Transactional(readOnly = true)
    public List<MenuDay> serviceDays(int count) {
        LocalDate today = clock.today();
        Instant now = clock.now().toInstant();
        Map<LocalDate, Menu> byDate =
                menus.findByMenuDateBetweenOrderByMenuDateAsc(today, today.plusDays(count * 2L)).stream()
                        .collect(Collectors.toMap(Menu::getMenuDate, Function.identity()));
        List<MenuDay> days = new ArrayList<>();
        for (LocalDate date = today; days.size() < count; date = date.plusDays(1)) {
            if (date.getDayOfWeek() == DayOfWeek.SUNDAY) {
                continue;
            }
            Menu menu = byDate.get(date);
            days.add(
                    menu == null
                            ? new MenuDay(date, null, null, 0)
                            : new MenuDay(
                                    date,
                                    menu.getStatus(),
                                    menu.orderingState(now),
                                    menu.getItems().size()));
        }
        return days;
    }

    // --- Public --------------------------------------------------------------------------------------------------

    /** Published menus from today for the next two weeks, for the date picker. */
    @Transactional(readOnly = true)
    List<PublicMenuSummary> upcoming() {
        LocalDate today = clock.today();
        Instant now = clock.now().toInstant();
        return menus
                .findByStatusAndMenuDateBetweenOrderByMenuDateAsc(
                        MenuStatus.PUBLISHED, today, today.plusDays(PLANNING_DAYS - 1L))
                .stream()
                .map(m -> new PublicMenuSummary(m.getMenuDate(), m.orderingState(now), tiffinsSoldOut(m)))
                .toList();
    }

    /** A published menu; drafts and missing menus look the same to the public (404). */
    @Transactional(readOnly = true)
    PublicMenuView publicView(LocalDate date) {
        Menu menu = menus.findByMenuDate(date)
                .filter(m -> m.getStatus() == MenuStatus.PUBLISHED)
                .orElseThrow(() -> ApiException.notFound("Menu"));
        Map<UUID, CatalogueItemView> catalogueItems = catalogueItems(menu);
        BusinessSettings prices = settings.current();
        Map<UUID, Integer> held = usage.heldByItem(menu.getId());

        List<PublicDish> dishes = new ArrayList<>();
        List<PublicBase> bases = new ArrayList<>();
        List<PublicExtra> extras = new ArrayList<>();
        for (MenuItem item : menu.getItems()) {
            CatalogueItemView c = catalogueItems.get(item.getCatalogueItemId());
            boolean soldOut = itemSoldOut(item, held);
            switch (c.kind()) {
                case SABJI, DAL ->
                    dishes.add(new PublicDish(item.getId(), c.kind(), c.name(), c.description(), soldOut));
                case BREAD, RICE ->
                    bases.add(new PublicBase(item.getId(), c.kind(), c.name(), c.description(), c.setSize(), soldOut));
                case EXTRA -> extras.add(new PublicExtra(item.getId(), c.name(), c.description(), c.price(), soldOut));
            }
        }
        return new PublicMenuView(
                menu.getMenuDate(),
                menu.getDeadlineAt(),
                menu.getClosingAt(),
                menu.isLateOrdersEnabled(),
                menu.orderingState(clock.now().toInstant()),
                new StandardPrices(prices.standardHalfPrice(), prices.standardFullPrice()),
                prices.confirmedByText().isBlank() ? null : prices.confirmedByText(),
                tiffinsSoldOut(menu),
                dishes,
                bases,
                extras);
    }

    // --- Sold-out state (BUSINESS_RULES §8) -------------------------------------------------------------------------

    private boolean tiffinsSoldOut(Menu menu) {
        return menu.getTiffinLimit() != null && usage.heldTiffins(menu.getId()) >= menu.getTiffinLimit();
    }

    private boolean itemSoldOut(MenuItem item, Map<UUID, Integer> held) {
        return !item.isAvailable()
                || (item.getItemLimit() != null && held.getOrDefault(item.getId(), 0) >= item.getItemLimit());
    }

    // --- For the order module ------------------------------------------------------------------------------------

    /** The menu for a date, with item details, without locking. */
    @Transactional(readOnly = true)
    public java.util.Optional<OrderableMenu> orderable(LocalDate date) {
        return menus.findByMenuDate(date).map(this::toOrderable);
    }

    /** A menu by id, with item details, without locking. */
    @Transactional(readOnly = true)
    public OrderableMenu orderableById(UUID menuId) {
        return menus.findById(menuId).map(this::toOrderable).orElseThrow(() -> ApiException.notFound("Menu"));
    }

    /** Locks the menu row for the rest of the caller's transaction (BUSINESS_RULES §8) and returns it. */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public OrderableMenu lockForOrdering(UUID menuId) {
        boolean exists = !entityManager
                .createNativeQuery("select id from menus where id = :id for update")
                .setParameter("id", menuId)
                .getResultList()
                .isEmpty();
        if (!exists) {
            throw ApiException.notFound("Menu");
        }
        // Load it again now that we own the row: an earlier, unlocked read in this transaction may hold a stale copy
        // of the order sequence, limits and items.
        menus.findById(menuId).ifPresent(entityManager::detach);
        return toOrderable(menus.findById(menuId).orElseThrow(() -> ApiException.notFound("Menu")));
    }

    /** The next order number for a menu the caller has locked (call lockForOrdering first): menu date + running number, e.g. 091226-017. */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public String allocateOrderNumber(UUID menuId) {
        Menu menu = menus.findById(menuId).orElseThrow(() -> ApiException.notFound("Menu"));
        return ORDER_DATE.format(menu.getMenuDate()) + "-%03d".formatted(menu.takeOrderSeq());
    }

    private static final DateTimeFormatter ORDER_DATE = DateTimeFormatter.ofPattern("ddMMyy");

    private OrderableMenu toOrderable(Menu menu) {
        Map<UUID, CatalogueItemView> catalogueItems = catalogueItems(menu);
        Map<UUID, OrderableMenu.Item> items = new java.util.LinkedHashMap<>();
        for (MenuItem item : menu.getItems()) {
            CatalogueItemView c = catalogueItems.get(item.getCatalogueItemId());
            items.put(
                    item.getId(),
                    new OrderableMenu.Item(
                            item.getId(),
                            c.kind(),
                            c.name(),
                            c.setSize(),
                            c.price(),
                            item.isAvailable(),
                            item.getItemLimit()));
        }
        return new OrderableMenu(
                menu.getId(),
                menu.getMenuDate(),
                menu.getStatus(),
                menu.getDeadlineAt(),
                menu.getClosingAt(),
                menu.isLateOrdersEnabled(),
                menu.getTiffinLimit(),
                items);
    }

    // --- Helpers -------------------------------------------------------------------------------------------------

    private Menu menu(LocalDate date) {
        return menus.findByMenuDate(date).orElseThrow(() -> ApiException.notFound("Menu"));
    }

    private Map<UUID, CatalogueItemView> catalogueItems(Menu menu) {
        return catalogue.findAll(
                menu.getItems().stream().map(MenuItem::getCatalogueItemId).toList());
    }

    private void requireNotPast(LocalDate date) {
        if (date.isBefore(clock.today())) {
            throw ApiException.badRequest("MENU_DATE_PAST", "Menus for past dates cannot be changed");
        }
    }

    private Instant at(LocalDate date, String hhmm) {
        return at(date, LocalTime.parse(hhmm));
    }

    private Instant at(LocalDate date, LocalTime time) {
        return date.atTime(time).atZone(clock.zone()).toInstant();
    }

    private String localTime(Instant instant) {
        return HH_MM.format(instant.atZone(clock.zone()));
    }
}
