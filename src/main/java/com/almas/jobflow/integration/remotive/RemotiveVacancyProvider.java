package com.almas.jobflow.integration.remotive;

import com.almas.jobflow.config.VacancyProperties;
import com.almas.jobflow.integration.ImportedVacancy;
import com.almas.jobflow.integration.TextUtils;
import com.almas.jobflow.integration.VacancyProvider;
import com.almas.jobflow.model.VacancySource;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Locale;

/**
 * Удалённые IT-вакансии с remotive.com (бесплатный открытый API).
 * Условия Remotive: показывать ссылку на оригинал и указывать Remotive как источник,
 * запрашивать не чаще ~4 раз в день. Мы загружаем раз в 6 часов.
 */
@Component
public class RemotiveVacancyProvider implements VacancyProvider {

    private final RestClient restClient;
    private final VacancyProperties.Remotive properties;

    public RemotiveVacancyProvider(RestClient.Builder restClientBuilder, VacancyProperties properties) {
        this.restClient = restClientBuilder.build();
        this.properties = properties.remotive();
    }

    @Override
    public VacancySource source() {
        return VacancySource.REMOTIVE;
    }

    @Override
    public boolean isEnabled() {
        return properties.enabled();
    }

    @Override
    public List<ImportedVacancy> fetch() {
        RemotiveResponse response = restClient.get()
                .uri(properties.url())
                .retrieve()
                .body(RemotiveResponse.class);

        if (response == null || response.jobs() == null) {
            return List.of();
        }
        return response.jobs().stream()
                .map(this::toImported)
                .toList();
    }

    private ImportedVacancy toImported(RemotiveJob job) {
        return new ImportedVacancy(
                VacancySource.REMOTIVE,
                String.valueOf(job.id()),
                job.title(),
                job.companyName(),
                job.companyLogo(),
                null,
                true,
                TextUtils.blankToNull(job.candidateRequiredLocation()),
                null,
                null,
                null,
                TextUtils.truncate(TextUtils.blankToNull(job.salary()), 255),
                null,
                humanizeJobType(job.jobType()),
                job.tags() == null ? null
                        : TextUtils.truncate(String.join(", ", job.tags()).toLowerCase(Locale.ROOT), 2000),
                TextUtils.htmlToText(job.description()),
                job.url(),
                parseDate(job.publicationDate())
        );
    }

    /** "full_time" -> "Full time" */
    private static String humanizeJobType(String jobType) {
        String value = TextUtils.blankToNull(jobType);
        if (value == null) {
            return null;
        }
        String spaced = value.replace('_', ' ');
        return Character.toUpperCase(spaced.charAt(0)) + spaced.substring(1);
    }

    /** Remotive присылает "2026-12-14T20:34:41" без часового пояса — считаем, что это UTC. */
    private static Instant parseDate(String value) {
        if (value == null) {
            return null;
        }
        try {
            return LocalDateTime.parse(value).toInstant(ZoneOffset.UTC);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    // ---- Форма JSON, который возвращает Remotive ----

    @JsonIgnoreProperties(ignoreUnknown = true)
    record RemotiveResponse(List<RemotiveJob> jobs) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record RemotiveJob(
            long id,
            String url,
            String title,
            @JsonProperty("company_name") String companyName,
            @JsonProperty("company_logo") String companyLogo,
            List<String> tags,
            @JsonProperty("job_type") String jobType,
            @JsonProperty("publication_date") String publicationDate,
            @JsonProperty("candidate_required_location") String candidateRequiredLocation,
            String salary,
            String description
    ) {
    }
}
