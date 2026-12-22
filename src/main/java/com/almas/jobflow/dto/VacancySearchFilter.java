package com.almas.jobflow.dto;

import com.almas.jobflow.model.ExperienceLevel;
import com.almas.jobflow.model.VacancySource;

import java.util.List;

/**
 * Фильтры поиска. Все поля необязательные: null или пустой список = фильтр не применяется.
 *
 * city и experience — списки: параметр можно повторить (?city=Алматы&city=Астана),
 * и подойдёт вакансия с любым из значений («ИЛИ»). Один параметр, как раньше, — это список
 * из одного элемента. Между разными параметрами по-прежнему «И».
 *
 * @param q          текст: ищем в названии, компании и навыках ("java", "Kaspi")
 * @param city       города, точное совпадение без учёта регистра ("Алматы")
 * @param remote     true — только удалёнка
 * @param experience требуемый опыт (один или несколько уровней)
 * @param source     источник (HH, REMOTIVE)
 * @param salaryFrom минимальная желаемая зарплата (в валюте вакансии)
 */
public record VacancySearchFilter(
        String q,
        List<String> city,
        Boolean remote,
        List<ExperienceLevel> experience,
        VacancySource source,
        Integer salaryFrom
) {
}
