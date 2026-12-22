package com.almas.jobflow;

import com.almas.jobflow.integration.ImportedVacancy;
import com.almas.jobflow.integration.VacancyProvider;
import com.almas.jobflow.model.ExperienceLevel;
import com.almas.jobflow.model.VacancySource;
import com.almas.jobflow.repository.VacancyRepository;
import com.almas.jobflow.service.VacancyImportService;
import com.almas.jobflow.service.VacancyImportService.ImportResult;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Настоящая база PostgreSQL в Docker (Testcontainers): импорт + поиск через HTTP. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class VacancyIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private VacancyImportService importService;

    @Autowired
    private VacancyRepository repository;

    @BeforeEach
    void cleanDatabase() {
        repository.deleteAll();
    }

    @Test
    void importingTwiceUpdatesInsteadOfDuplicating() {
        FakeProvider provider = new FakeProvider(List.of(
                vacancy("1", "Java Developer", "Алматы", false, 400000, 600000, "java, spring"),
                vacancy("2", "Frontend Developer", "Астана", false, 300000, null, "react")));

        ImportResult first = importService.importFrom(provider);
        ImportResult second = importService.importFrom(provider);

        assertThat(first.created()).isEqualTo(2);
        assertThat(second.created()).isZero();
        assertThat(second.updated()).isEqualTo(2);
        assertThat(repository.count()).isEqualTo(2);
    }

    @Test
    void searchIsPublicAndSupportsFilters() throws Exception {
        importService.importFrom(new FakeProvider(List.of(
                vacancy("1", "Java Developer", "Алматы", false, 400000, 600000, "java, spring"),
                vacancy("2", "Frontend Developer", "Астана", false, 300000, null, "react"),
                vacancy("3", "Backend Engineer", null, true, null, null, "java, kotlin"))));

        // Без токена — 200, вакансии видны всем
        mockMvc.perform(get("/api/vacancies"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(3)));

        // Текст ищется и в навыках: "java" найдёт вакансии 1 и 3
        mockMvc.perform(get("/api/vacancies").param("q", "JAVA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(2)));

        mockMvc.perform(get("/api/vacancies").param("city", "алматы"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].title").value("Java Developer"))
                .andExpect(jsonPath("$.content[0].skills[1]").value("spring"));

        mockMvc.perform(get("/api/vacancies").param("remote", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].title").value("Backend Engineer"));

        mockMvc.perform(get("/api/vacancies").param("salaryFrom", "350000"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.content[0].title").value("Java Developer"));

        mockMvc.perform(get("/api/vacancies/cities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));
    }

    @Test
    void detailsAndErrors() throws Exception {
        importService.importFrom(new FakeProvider(List.of(
                vacancy("1", "Java Developer", "Алматы", false, null, null, "java"))));
        Long id = repository.findAll().getFirst().getId();

        mockMvc.perform(get("/api/vacancies/" + id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.description").value("Описание Java Developer"));

        mockMvc.perform(get("/api/vacancies/999999"))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/vacancies").param("experience", "GURU"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/vacancies").param("sort", "nonsense"))
                .andExpect(status().isBadRequest());
    }

    private static ImportedVacancy vacancy(String id, String title, String city, boolean remote,
                                           Integer salaryFrom, Integer salaryTo, String skills) {
        return new ImportedVacancy(VacancySource.HH, id, title, "Company " + id, null, city, remote, null,
                salaryFrom, salaryTo, salaryFrom == null ? null : "KZT", null,
                ExperienceLevel.BETWEEN_1_AND_3, "Полная занятость", skills,
                "Описание " + title, "https://hh.kz/vacancy/" + id, Instant.parse("2026-12-17T10:00:00Z"));
    }

    /** Источник-заглушка: отдаёт заранее заданный список, без интернета. */
    private record FakeProvider(List<ImportedVacancy> vacancies) implements VacancyProvider {
        @Override
        public VacancySource source() {
            return VacancySource.HH;
        }

        @Override
        public boolean isEnabled() {
            return true;
        }

        @Override
        public List<ImportedVacancy> fetch() {
            return vacancies;
        }
    }
}
