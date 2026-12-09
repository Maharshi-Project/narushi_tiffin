package com.narushi.menu;

import com.narushi.common.ApiException;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

/** The lunch menu for one date: which catalogue items are on it, its times and its tiffin limit. */
@Entity
@Table(name = "menus")
public class Menu {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(updatable = false)
    private LocalDate menuDate;

    @Enumerated(EnumType.STRING)
    private MenuStatus status = MenuStatus.DRAFT;

    private Instant deadlineAt;

    private Instant closingAt;

    private boolean lateOrdersEnabled = true;

    private Integer tiffinLimit;

    private int nextOrderSeq = 1;

    private Instant publishedAt;

    @Column(updatable = false)
    private UUID createdBy;

    @CreationTimestamp
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;

    @OneToMany(mappedBy = "menu", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("sortOrder")
    private List<MenuItem> items = new ArrayList<>();

    protected Menu() {}

    Menu(LocalDate menuDate, Instant deadlineAt, Instant closingAt, UUID createdBy) {
        this.menuDate = menuDate;
        this.deadlineAt = deadlineAt;
        this.closingAt = closingAt;
        this.createdBy = createdBy;
    }

    OrderingState orderingState(Instant now) {
        if (!now.isBefore(closingAt)) {
            return OrderingState.CLOSED;
        }
        if (now.isBefore(deadlineAt)) {
            return OrderingState.OPEN;
        }
        return lateOrdersEnabled ? OrderingState.LATE : OrderingState.CLOSED;
    }

    void setTimes(Instant deadline, Instant closing) {
        if (deadline.isAfter(closing)) {
            throw ApiException.invalidField("deadlineTime", "The deadline must not be after the closing time");
        }
        this.deadlineAt = deadline;
        this.closingAt = closing;
    }

    void setLateOrdersEnabled(boolean value) {
        this.lateOrdersEnabled = value;
    }

    void setTiffinLimit(Integer value) {
        this.tiffinLimit = value;
    }

    void publish(Instant now) {
        if (status == MenuStatus.DRAFT) {
            status = MenuStatus.PUBLISHED;
            publishedAt = now;
        }
    }

    /** Close ordering (BUSINESS_RULES §1): the closing time becomes now, pulling the deadline back with it. */
    void closeOrdering(Instant now) {
        if (status != MenuStatus.PUBLISHED) {
            throw ApiException.conflict("MENU_NOT_PUBLISHED", "Only a published menu takes orders");
        }
        if (!now.isBefore(closingAt)) {
            throw ApiException.conflict("ORDERING_ALREADY_CLOSED", "Ordering for this menu is already closed");
        }
        closingAt = now;
        if (deadlineAt.isAfter(now)) {
            deadlineAt = now;
        }
    }

    public UUID getId() {
        return id;
    }

    public LocalDate getMenuDate() {
        return menuDate;
    }

    public MenuStatus getStatus() {
        return status;
    }

    public Instant getDeadlineAt() {
        return deadlineAt;
    }

    public Instant getClosingAt() {
        return closingAt;
    }

    public boolean isLateOrdersEnabled() {
        return lateOrdersEnabled;
    }

    public Integer getTiffinLimit() {
        return tiffinLimit;
    }

    public Instant getPublishedAt() {
        return publishedAt;
    }

    public List<MenuItem> getItems() {
        return items;
    }
}
