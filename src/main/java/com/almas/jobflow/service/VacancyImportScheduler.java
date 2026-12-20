package com.almas.jobflow.service;

import com.almas.jobflow.config.VacancyProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Запускает загрузку вакансий:
 *  - один раз сразу после старта приложения (в фоне, чтобы не тормозить запуск);
 *  - затем по расписанию, по умолчанию каждые 6 часов.
 * Выключается настройкой jobflow.vacancies.import-enabled=false (так сделано в тестах).
 */
@Component
@ConditionalOnProperty(name = "jobflow.vacancies.import-enabled", havingValue = "true", matchIfMissing = true)
public class VacancyImportScheduler {

    private final VacancyImportService importService;
    private final VacancyProperties properties;

    public VacancyImportScheduler(VacancyImportService importService, VacancyProperties properties) {
        this.importService = importService;
        this.properties = properties;
    }

    @Async
    @EventListener(ApplicationReadyEvent.class)
    public void importOnStartup() {
        if (properties.importOnStartup()) {
            importService.importAll();
        }
    }

    @Scheduled(cron = "${jobflow.vacancies.import-cron:0 0 */6 * * *}")
    public void importBySchedule() {
        importService.importAll();
    }
}
