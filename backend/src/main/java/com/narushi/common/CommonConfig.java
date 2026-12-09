package com.narushi.common;

import java.time.Clock;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(AppProperties.class)
class CommonConfig {

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }
}
