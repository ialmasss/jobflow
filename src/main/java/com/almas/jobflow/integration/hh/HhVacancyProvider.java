package com.almas.jobflow.integration.hh;

import com.almas.jobflow.config.VacancyProperties;
import com.almas.jobflow.integration.ImportedVacancy;
import com.almas.jobflow.integration.TextUtils;
import com.almas.jobflow.integration.VacancyProvider;
import com.almas.jobflow.model.ExperienceLevel;
import com.almas.jobflow.model.VacancySource;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/**
 * Вакансии с hh.kz через официальный API (api.hh.ru, регион 40 = Казахстан).
 * Работает только с токеном приложения: зарегистрируй приложение на dev.hh.ru
 * и впиши токен в jobflow.vacancies.hh.token. Без токена источник выключен.
 */
@Component
public class HhVacancyProvider implements VacancyProvider {

    private static final String BASE_URL = "https://api.hh.ru";
    private static final int PER_PAGE = 100;
    /** hh присылает дату как "2026-12-17T10:00:00+0500" (без двоеточия в поясе) */
    private static final DateTimeFormatter HH_DATE = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ssZ");

    private final RestClient restClient;
    private final VacancyProperties.Hh properties;

    public HhVacancyProvider(RestClient.Builder restClientBuilder, VacancyProperties properties) {
        this.properties = properties.hh();
        this.restClient = restClientBuilder
                .baseUrl(BASE_URL)
                .defaultHeader("HH-User-Agent", this.properties.userAgent())
                .build();
    }

    @Override
    public VacancySource source() {
        return VacancySource.HH;
    }

    @Override
    public boolean isEnabled() {
        return !properties.token().isBlank();
    }

    @Override
    public List<ImportedVacancy> fetch() {
        List<ImportedVacancy> result = new ArrayList<>();
        for (int page = 0; page < properties.maxPages(); page++) {
            HhSearchResponse response = fetchPage(page);
            if (response == null || response.items() == null) {
                break;
            }
            response.items().forEach(item -> result.add(toImported(item)));
            if (page >= response.pages() - 1) {
                break; // это была последняя страница
            }
        }
        return result;
    }

    private HhSearchResponse fetchPage(int page) {
        return restClient.get()
                .uri(builder -> builder.path("/vacancies")
                        .queryParam("area", properties.area())
                        .queryParam("professional_role", properties.professionalRoles().toArray())
                        .queryParam("per_page", PER_PAGE)
                        .queryParam("page", page)
                        .queryParam("order_by", "publication_time")
                        .build())
                .header("Authorization", "Bearer " + properties.token())
                .retrieve()
                .body(HhSearchResponse.class);
    }

    ImportedVacancy toImported(HhVacancy item) {
        HhSalary salary = item.salary();
        return new ImportedVacancy(
                VacancySource.HH,
                item.id(),
                item.name(),
                item.employer() == null ? null : item.employer().name(),
                item.employer() == null || item.employer().logoUrls() == null ? null
                        : item.employer().logoUrls().get("90"),
                item.area() == null ? null : item.area().name(),
                isRemote(item),
                null,
                salary == null ? null : salary.from(),
                salary == null ? null : salary.to(),
                salary == null ? null : salary.currency(),
                null,
                mapExperience(item.experience()),
                item.employment() == null ? null : item.employment().name(),
                null,
                snippetToText(item.snippet()),
                item.alternateUrl(),
                parseDate(item.publishedAt())
        );
    }

    private static boolean isRemote(HhVacancy item) {
        boolean remoteSchedule = item.schedule() != null && "remote".equals(item.schedule().id());
        boolean remoteFormat = item.workFormat() != null && item.workFormat().stream()
                .anyMatch(format -> "REMOTE".equals(format.id()));
        return remoteSchedule || remoteFormat;
    }

    private static ExperienceLevel mapExperience(HhIdName experience) {
        if (experience == null || experience.id() == null) {
            return null;
        }
        return switch (experience.id()) {
            case "noExperience" -> ExperienceLevel.NO_EXPERIENCE;
            case "between1And3" -> ExperienceLevel.BETWEEN_1_AND_3;
            case "between3And6" -> ExperienceLevel.BETWEEN_3_AND_6;
            case "moreThan6" -> ExperienceLevel.MORE_THAN_6;
            default -> null;
        };
    }

    /** В поиске hh даёт только короткие "требования" и "обязанности" с тегами <highlighttext>. */
    private static String snippetToText(HhSnippet snippet) {
        if (snippet == null) {
            return null;
        }
        String text = Stream.of(snippet.requirement(), snippet.responsibility())
                .map(TextUtils::htmlToText)
                .filter(part -> part != null && !part.isBlank())
                .collect(Collectors.joining("\n\n"));
        return text.isEmpty() ? null : text;
    }

    private static Instant parseDate(String value) {
        if (value == null) {
            return null;
        }
        try {
            return OffsetDateTime.parse(value, HH_DATE).toInstant();
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    // ---- Форма JSON, который возвращает api.hh.ru/vacancies ----

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HhSearchResponse(List<HhVacancy> items, int pages) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HhVacancy(
            String id,
            String name,
            HhIdName area,
            HhSalary salary,
            HhEmployer employer,
            HhSnippet snippet,
            HhIdName experience,
            HhIdName employment,
            HhIdName schedule,
            @JsonProperty("work_format") List<HhIdName> workFormat,
            @JsonProperty("alternate_url") String alternateUrl,
            @JsonProperty("published_at") String publishedAt
    ) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HhIdName(String id, String name) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HhSalary(Integer from, Integer to, String currency) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HhEmployer(String name, @JsonProperty("logo_urls") Map<String, String> logoUrls) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    record HhSnippet(String requirement, String responsibility) {
    }
}
