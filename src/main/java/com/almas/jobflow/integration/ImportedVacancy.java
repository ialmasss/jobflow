package com.almas.jobflow.integration;

import com.almas.jobflow.model.ExperienceLevel;
import com.almas.jobflow.model.VacancySource;

import java.time.Instant;

/**
 * Вакансия в "общем" виде. Каждый источник (hh, Remotive) приводит
 * свой JSON к этому формату, а дальше код работает одинаково для всех.
 */
public record ImportedVacancy(
        VacancySource source,
        String externalId,
        String title,
        String companyName,
        String companyLogo,
        String city,
        boolean remote,
        String locationNote,
        Integer salaryFrom,
        Integer salaryTo,
        String salaryCurrency,
        String salaryText,
        ExperienceLevel experience,
        String employmentType,
        String skills,
        String description,
        String url,
        Instant publishedAt
) {
}
