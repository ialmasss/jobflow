package com.almas.jobflow.config;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

import java.time.Clock;

/**
 * @EnableScheduling — включает @Scheduled (задачи по расписанию).
 * @EnableAsync — включает @Async (запуск метода в фоновом потоке).
 */
@Configuration
@EnableScheduling
@EnableAsync
@EnableConfigurationProperties({VacancyProperties.class, CorsProperties.class})
public class AppConfig {

    /** Текущее время берём через Clock — в тестах его легко подменить. */
    @Bean
    public Clock clock() {
        return Clock.systemUTC();
    }
}
