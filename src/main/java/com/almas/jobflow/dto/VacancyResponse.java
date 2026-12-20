package com.almas.jobflow.dto;

import com.almas.jobflow.model.ExperienceLevel;
import com.almas.jobflow.model.Vacancy;
import com.almas.jobflow.model.VacancySource;

import java.time.Instant;
import java.util.List;

/** Полная вакансия (страница одной вакансии) — с описанием. */
public record VacancyResponse(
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
        String description,
        String url,
        Instant publishedAt
) {

    public static VacancyResponse from(Vacancy v) {
        return new VacancyResponse(
                v.getId(), v.getSource(), v.getTitle(), v.getCompanyName(), v.getCompanyLogo(),
                v.getCity(), v.isRemote(), v.getLocationNote(),
                v.getSalaryFrom(), v.getSalaryTo(), v.getSalaryCurrency(), v.getSalaryText(),
                v.getExperience(), v.getEmploymentType(),
                VacancySummaryResponse.splitSkills(v.getSkills()),
                v.getDescription(), v.getUrl(), v.getPublishedAt());
    }
}
