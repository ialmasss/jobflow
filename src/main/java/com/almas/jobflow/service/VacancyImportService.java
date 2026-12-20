package com.almas.jobflow.service;

import com.almas.jobflow.config.VacancyProperties;
import com.almas.jobflow.integration.ImportedVacancy;
import com.almas.jobflow.integration.VacancyProvider;
import com.almas.jobflow.model.Vacancy;
import com.almas.jobflow.model.VacancySource;
import com.almas.jobflow.repository.VacancyRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Забирает вакансии у всех включённых источников и сохраняет в базу.
 * Если вакансия уже есть (тот же source + externalId) — обновляем её, иначе создаём.
 */
@Service
public class VacancyImportService {

    private static final Logger log = LoggerFactory.getLogger(VacancyImportService.class);

    private final List<VacancyProvider> providers;
    private final VacancyRepository repository;
    private final TransactionTemplate transactionTemplate;
    private final VacancyProperties properties;
    private final Clock clock;

    public VacancyImportService(List<VacancyProvider> providers,
                                VacancyRepository repository,
                                TransactionTemplate transactionTemplate,
                                VacancyProperties properties,
                                Clock clock) {
        this.providers = providers;
        this.repository = repository;
        this.transactionTemplate = transactionTemplate;
        this.properties = properties;
        this.clock = clock;
    }

    public record ImportResult(VacancySource source, int created, int updated, int deleted) {
    }

    /** Загружает из всех источников. Ошибка одного источника не мешает остальным. */
    public void importAll() {
        for (VacancyProvider provider : providers) {
            if (!provider.isEnabled()) {
                log.info("Vacancy source {} is disabled, skipping", provider.source());
                continue;
            }
            try {
                ImportResult result = importFrom(provider);
                log.info("Vacancy import {}: created={}, updated={}, deleted={}",
                        result.source(), result.created(), result.updated(), result.deleted());
            } catch (Exception e) {
                log.warn("Vacancy import from {} failed: {}", provider.source(), e.getMessage());
            }
        }
    }

    public ImportResult importFrom(VacancyProvider provider) {
        // Сначала скачиваем (долго, по сети) — вне транзакции.
        List<ImportedVacancy> fetched = provider.fetch();
        // Потом быстро сохраняем всё одной транзакцией.
        return transactionTemplate.execute(status -> save(provider.source(), fetched));
    }

    private ImportResult save(VacancySource source, List<ImportedVacancy> fetched) {
        Instant now = clock.instant();

        // Убираем дубликаты внутри одной загрузки (источник может повторить вакансию на разных страницах).
        Map<String, ImportedVacancy> byExternalId = fetched.stream()
                .filter(v -> v.externalId() != null && v.title() != null && v.url() != null)
                .collect(Collectors.toMap(ImportedVacancy::externalId, Function.identity(),
                        (first, second) -> first, LinkedHashMap::new));

        Map<String, Vacancy> existing = repository
                .findBySourceAndExternalIdIn(source, byExternalId.keySet()).stream()
                .collect(Collectors.toMap(Vacancy::getExternalId, Function.identity()));

        int created = 0;
        int updated = 0;
        for (ImportedVacancy imported : byExternalId.values()) {
            Vacancy vacancy = existing.get(imported.externalId());
            if (vacancy == null) {
                vacancy = new Vacancy();
                created++;
            } else {
                updated++;
            }
            apply(imported, vacancy);
            vacancy.setLastSeenAt(now);
            repository.save(vacancy);
        }

        // Если источник ничего не вернул — скорее всего, он сломан, а не все вакансии закрыты. Ничего не удаляем.
        int deleted = 0;
        if (!byExternalId.isEmpty()) {
            deleted = repository.deleteStale(source, now.minus(Duration.ofDays(properties.keepDays())));
        }
        return new ImportResult(source, created, updated, deleted);
    }

    private static void apply(ImportedVacancy from, Vacancy to) {
        to.setSource(from.source());
        to.setExternalId(from.externalId());
        to.setTitle(from.title());
        to.setCompanyName(from.companyName());
        to.setCompanyLogo(from.companyLogo());
        to.setCity(from.city());
        to.setRemote(from.remote());
        to.setLocationNote(from.locationNote());
        to.setSalaryFrom(from.salaryFrom());
        to.setSalaryTo(from.salaryTo());
        to.setSalaryCurrency(from.salaryCurrency());
        to.setSalaryText(from.salaryText());
        to.setExperience(from.experience());
        to.setEmploymentType(from.employmentType());
        to.setSkills(from.skills());
        to.setDescription(from.description());
        to.setUrl(from.url());
        to.setPublishedAt(from.publishedAt());
    }
}
