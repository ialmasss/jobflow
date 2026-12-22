package com.almas.jobflow.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.util.List;

/**
 * Настройки раздела вакансий (префикс jobflow.vacancies в application.properties).
 * У всего есть значения по умолчанию, поэтому в properties можно ничего не писать.
 */
@ConfigurationProperties("jobflow.vacancies")
public record VacancyProperties(
        /** Загружать ли вакансии автоматически (в тестах выключаем). */
        @DefaultValue("true") boolean importEnabled,
        /** Сразу после запуска приложения загрузить вакансии. */
        @DefaultValue("true") boolean importOnStartup,
        /** Вакансия, которую источник не отдавал столько дней, удаляется. */
        @DefaultValue("14") int keepDays,
        @DefaultValue Remotive remotive,
        @DefaultValue Hh hh
) {

    public record Remotive(
            @DefaultValue("true") boolean enabled,
            @DefaultValue("https://remotive.com/api/remote-jobs?category=software-dev") String url
    ) {
    }

    /**
     * hh.kz отдаёт вакансии только приложениям с токеном (иначе 403).
     * Пока token пустой — источник выключен.
     */
    public record Hh(
            @DefaultValue("") String token,
            /** hh требует заголовок вида "Jobflow/1.0 (you@mail.com)" */
            @DefaultValue("Jobflow/1.0") String userAgent,
            /** 40 = Казахстан */
            @DefaultValue("40") String area,
            /** 96 программист, 160 DevOps, 124 тестировщик, 165 data scientist */
            @DefaultValue({"96", "160", "124", "165"}) List<String> professionalRoles,
            /** Сколько страниц по 100 вакансий забирать за раз */
            @DefaultValue("5") int maxPages
    ) {
    }
}
