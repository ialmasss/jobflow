package com.almas.jobflow.integration;

import com.almas.jobflow.model.VacancySource;

import java.util.List;

/**
 * Источник вакансий. Чтобы подключить новый сайт, достаточно написать
 * класс с @Component, который реализует этот интерфейс:
 * Spring сам найдёт его и начнёт загружать вакансии.
 */
public interface VacancyProvider {

    VacancySource source();

    /** false — источник выключен (например, нет API-ключа), его пропускаем. */
    boolean isEnabled();

    List<ImportedVacancy> fetch();
}
