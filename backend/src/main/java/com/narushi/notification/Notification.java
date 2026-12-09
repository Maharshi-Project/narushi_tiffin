package com.narushi.notification;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** An in-app message for a customer (bell + list), read the next time they open the app. */
@Entity
@Table(name = "notifications")
class Notification {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    private UUID customerId;

    @Enumerated(EnumType.STRING)
    private NotificationType type;

    private String title;

    private String body;

    private String link;

    private Instant readAt;

    private Instant createdAt;

    protected Notification() {}

    Notification(UUID customerId, NotificationType type, String title, String body, String link, Instant now) {
        this.customerId = customerId;
        this.type = type;
        this.title = title;
        this.body = body;
        this.link = link;
        this.createdAt = now;
    }

    UUID getId() {
        return id;
    }

    NotificationType getType() {
        return type;
    }

    String getTitle() {
        return title;
    }

    String getBody() {
        return body;
    }

    String getLink() {
        return link;
    }

    Instant getReadAt() {
        return readAt;
    }

    Instant getCreatedAt() {
        return createdAt;
    }
}
