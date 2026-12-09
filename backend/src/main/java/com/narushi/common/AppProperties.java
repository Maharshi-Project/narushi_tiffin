package com.narushi.common;

import java.time.ZoneId;
import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(ZoneId businessTimezone, Cors cors) {

    public record Cors(List<String> allowedOrigins) {}
}
