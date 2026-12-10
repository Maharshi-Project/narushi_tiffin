package com.narushi.order;

import com.narushi.common.BusinessClock;
import java.time.Duration;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Time-based transitions (DATABASE_DESIGN §6): unconfirmed orders expire when their menu date ends, pending change
 * requests lapse at closing time. Free hosting may sleep through a schedule, so this runs on a schedule, at startup
 * and before order reads; it is idempotent.
 */
@Component
class OrderSweeper {

    private static final Logger log = LoggerFactory.getLogger(OrderSweeper.class);
    private static final Duration READ_INTERVAL = Duration.ofSeconds(30);

    private final OrderRepository orders;
    private final ChangeRequestRepository changeRequests;
    private final BusinessClock clock;
    private final TransactionTemplate newTransaction;
    private volatile Instant lastRun;

    OrderSweeper(
            OrderRepository orders,
            ChangeRequestRepository changeRequests,
            BusinessClock clock,
            PlatformTransactionManager transactions) {
        this.orders = orders;
        this.changeRequests = changeRequests;
        this.clock = clock;
        this.newTransaction = new TransactionTemplate(transactions);
        this.newTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    @EventListener(ApplicationReadyEvent.class)
    void onStartup() {
        sweep();
    }

    @Scheduled(fixedDelayString = "PT5M", initialDelayString = "PT5M")
    void onSchedule() {
        sweep();
    }

    /** Before reading orders: sweeps unless it ran in the last 30 seconds. */
    void sweepIfDue() {
        Instant last = lastRun;
        Instant now = clock.now().toInstant();
        if (last == null || Duration.between(last, now).abs().compareTo(READ_INTERVAL) > 0) {
            sweep();
        }
    }

    /**
     * Sweeps now. Actions that change an order or decide a change request call this rather than {@link #sweepIfDue}:
     * the menu day may have ended, or closing time passed, since the last sweep, and an expired order or lapsed
     * request must never be decided. Call it before taking any lock, as it runs in its own transaction.
     */
    void sweep() {
        Instant now = clock.now().toInstant();
        Integer[] counts = newTransaction.execute(
                status -> new Integer[] {orders.expireUnconfirmedBefore(clock.today()), changeRequests.lapseDue(now)});
        lastRun = now;
        if (counts != null && (counts[0] > 0 || counts[1] > 0)) {
            log.info("Expired {} unconfirmed orders, lapsed {} change requests", counts[0], counts[1]);
        }
    }
}
