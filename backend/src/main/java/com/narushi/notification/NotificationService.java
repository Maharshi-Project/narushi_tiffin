package com.narushi.notification;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Limit;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * In-app notifications (BUSINESS_RULES §12). They are written after the business transaction commits, in their own
 * transaction, so a failed notification can never undo a confirmation, rejection or decision (AGENTS rule 17).
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);

    private final NotificationRepository notifications;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    NotificationService(NotificationRepository notifications, ApplicationEventPublisher events, Clock clock) {
        this.notifications = notifications;
        this.events = events;
        this.clock = clock;
    }

    record Requested(UUID customerId, NotificationType type, String title, String body, String link) {}

    /** Queues a notification for when the current transaction commits (dropped if it rolls back). */
    public void notify(UUID customerId, NotificationType type, String title, String body, String link) {
        events.publishEvent(new Requested(customerId, type, title, body, link));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void save(Requested r) {
        try {
            notifications.save(
                    new Notification(r.customerId(), r.type(), r.title(), r.body(), r.link(), clock.instant()));
        } catch (RuntimeException e) {
            log.warn("Could not save {} notification for customer {}", r.type(), r.customerId(), e);
        }
    }

    record NotificationView(
            UUID id,
            NotificationType type,
            String title,
            String body,
            String link,
            Instant readAt,
            Instant createdAt) {}

    record Inbox(long unread, List<NotificationView> items) {}

    @Transactional(readOnly = true)
    Inbox inbox(UUID customerId) {
        List<NotificationView> items =
                notifications.findByCustomerIdOrderByCreatedAtDesc(customerId, Limit.of(50)).stream()
                        .map(n -> new NotificationView(
                                n.getId(),
                                n.getType(),
                                n.getTitle(),
                                n.getBody(),
                                n.getLink(),
                                n.getReadAt(),
                                n.getCreatedAt()))
                        .toList();
        return new Inbox(notifications.countByCustomerIdAndReadAtIsNull(customerId), items);
    }

    @Transactional
    void markAllRead(UUID customerId) {
        notifications.markAllRead(customerId, clock.instant());
    }
}
