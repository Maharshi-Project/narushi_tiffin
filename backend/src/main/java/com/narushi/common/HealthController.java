package com.narushi.common;

import java.time.ZonedDateTime;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class HealthController {

    private final JdbcTemplate jdbc;
    private final BusinessClock clock;

    HealthController(JdbcTemplate jdbc, BusinessClock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @GetMapping("/api/health")
    HealthResponse health() {
        String database = databaseStatus();
        String status = "UP".equals(database) ? "UP" : "DEGRADED";
        return new HealthResponse(status, database, clock.now());
    }

    private String databaseStatus() {
        try {
            jdbc.queryForObject("SELECT 1", Integer.class);
            return "UP";
        } catch (RuntimeException e) {
            return "DOWN";
        }
    }

    record HealthResponse(String status, String database, ZonedDateTime businessTime) {}
}
