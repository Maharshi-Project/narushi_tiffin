package com.narushi.settings;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

/** One business default stored as text; {@link SettingsService} owns parsing and validation. */
@Entity
@Table(name = "app_settings")
class AppSetting {

    @Id
    @Column(name = "key")
    private String key;

    private String value;

    private UUID updatedBy;

    private Instant updatedAt;

    protected AppSetting() {}

    AppSetting(String key) {
        this.key = key;
    }

    String getKey() {
        return key;
    }

    String getValue() {
        return value;
    }

    void set(String value, UUID adminId, Instant now) {
        if (!value.equals(this.value)) {
            this.value = value;
            this.updatedBy = adminId;
            this.updatedAt = now;
        }
    }
}
