package com.almas.jobflow.dto;

import com.almas.jobflow.model.ExperienceLevel;
import com.almas.jobflow.model.VacancySource;

/**
 * Фильтры поиска. Все поля необязательные: null = фильтр не применяется.
 *
 * @param q          текст: ищем в названии, компании и навыках ("java", "Kaspi")
 * @param city       город, точное совпадение ("Алматы")
 * @param remote     true — только удалёнка
 * @param experience требуемый опыт
 * @param source     источник (HH, REMOTIVE)
 * @param salaryFrom минимальная желаемая зарплата (в валюте вакансии)
 */
public record VacancySearchFilter(
        String q,
        String city,
        Boolean remote,
        ExperienceLevel experience,
        VacancySource source,
        Integer salaryFrom
) {
}
