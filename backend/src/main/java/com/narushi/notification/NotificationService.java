package com.narushi.notification;

import com.narushi.auth.Role;
import com.narushi.auth.UserRepository;
import com.narushi.common.ApiException;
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
 * In-app notifications for customers and admins (BUSINESS_RULES §12). They are written after the business transaction
 * commits, in their own transaction, so a failed notification can never undo a confirmation, rejection, order or
 * decision (AGENTS rule 17).
 */
@Service
public class NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationService.class);
    private static final int TITLE_MAX = 120;
    private static final int BODY_MAX = 500;

    private final NotificationRepository notifications;
    private final UserRepository users;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    NotificationService(
            NotificationRepository notifications, UserRepository users, ApplicationEventPublisher events, Clock clock) {
        this.notifications = notifications;
        this.users = users;
        this.events = events;
        this.clock = clock;
    }

    /** A notification waiting for its transaction to commit; {@code userId} null means every active admin. */
    record Requested(UUID userId, NotificationType type, String title, String body, String link) {}

    /** Queues a notification to one user for when the current transaction commits (dropped if it rolls back). */
    public void notify(UUID userId, NotificationType type, String title, String body, String link) {
        events.publishEvent(new Requested(userId, type, title, body, link));
    }

    /** Queues one notification per enabled admin for when the current transaction commits. */
    public void notifyAdmins(NotificationType type, String title, String body, String link) {
        events.publishEvent(new Requested(null, type, title, body, link));
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void save(Requested r) {
        try {
            List<UUID> recipients = r.userId() != null ? List.of(r.userId()) : users.findEnabledIdsByRole(Role.ADMIN);
            Instant now = clock.instant();
            String title = clip(r.title(), TITLE_MAX);
            String body = clip(r.body(), BODY_MAX);
            notifications.saveAll(recipients.stream()
                    .map(id -> new Notification(id, r.type(), title, body, r.link(), now))
                    .toList());
        } catch (RuntimeException e) {
            log.warn(
                    "Could not save {} notification for {}",
                    r.type(),
                    r.userId() != null ? "user " + r.userId() : "admins",
                    e);
        }
    }

    private static String clip(String text, int max) {
        return text.length() <= max ? text : text.substring(0, max - 1) + "…";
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
    Inbox inbox(UUID userId) {
        List<NotificationView> items = notifications.findByUserIdOrderByCreatedAtDesc(userId, Limit.of(50)).stream()
                .map(n -> new NotificationView(
                        n.getId(),
                        n.getType(),
                        n.getTitle(),
                        n.getBody(),
                        n.getLink(),
                        n.getReadAt(),
                        n.getCreatedAt()))
                .toList();
        return new Inbox(notifications.countByUserIdAndReadAtIsNull(userId), items);
    }

    @Transactional
    void markAllRead(UUID userId) {
        notifications.markAllRead(userId, clock.instant());
    }

    /** Marks one of the user's own notifications read; someone else's is reported as not found. Idempotent. */
    @Transactional
    void markRead(UUID userId, UUID notificationId) {
        notifications
                .findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> ApiException.notFound("Notification"))
                .markRead(clock.instant());
    }
}
