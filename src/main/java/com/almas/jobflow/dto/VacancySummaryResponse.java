package com.almas.jobflow.dto;

import com.almas.jobflow.model.ExperienceLevel;
import com.almas.jobflow.model.Vacancy;
import com.almas.jobflow.model.VacancySource;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

/** Карточка вакансии в списке — без длинного описания, чтобы ответ был лёгким. */
public record VacancySummaryResponse(
        Long id,
        VacancySource source,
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
        List<String> skills,
        String url,
        Instant publishedAt
) {

    public static VacancySummaryResponse from(Vacancy v) {
        return new VacancySummaryResponse(
                v.getId(), v.getSource(), v.getTitle(), v.getCompanyName(), v.getCompanyLogo(),
                v.getCity(), v.isRemote(), v.getLocationNote(),
                v.getSalaryFrom(), v.getSalaryTo(), v.getSalaryCurrency(), v.getSalaryText(),
                v.getExperience(), v.getEmploymentType(), splitSkills(v.getSkills()),
                v.getUrl(), v.getPublishedAt());
    }

    /** "java, spring" -> ["java", "spring"] */
    static List<String> splitSkills(String skills) {
        if (skills == null || skills.isBlank()) {
            return List.of();
        }
        return Arrays.stream(skills.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }
}
