package com.almas.jobflow;

import com.almas.jobflow.model.Vacancy;
import com.almas.jobflow.model.VacancySource;
import com.almas.jobflow.repository.VacancyRepository;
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

import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Вакансии без зарплаты (или без даты) всегда в конце списка, в какую сторону ни сортируй. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class VacancySortIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private VacancyRepository repository;

    @BeforeEach
    void setUp() {
        repository.deleteAll();
        save("no-salary", null, Instant.parse("2026-12-19T10:00:00Z"));
        save("small", 200000, Instant.parse("2026-12-18T10:00:00Z"));
        save("big", 900000, null);
        save("medium", 500000, Instant.parse("2026-12-17T10:00:00Z"));
    }

    @Test
    void salaryDescendingPutsVacanciesWithoutSalaryLast() throws Exception {
        mockMvc.perform(get("/api/vacancies").param("sort", "salaryFrom,desc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].title", contains("big", "medium", "small", "no-salary")));
    }

    @Test
    void salaryAscendingAlsoPutsVacanciesWithoutSalaryLast() throws Exception {
        mockMvc.perform(get("/api/vacancies").param("sort", "salaryFrom,asc"))
                .andExpect(jsonPath("$.content[*].title", contains("small", "medium", "big", "no-salary")));
    }

    @Test
    void defaultSortByDatePutsVacanciesWithoutDateLast() throws Exception {
        mockMvc.perform(get("/api/vacancies"))
                .andExpect(jsonPath("$.content[*].title", contains("no-salary", "small", "medium", "big")));
    }

    @Test
    void equalValuesAreOrderedByIdSoPagesAreStable() throws Exception {
        // У двух вакансий без зарплаты порядок задаёт id (новее — выше).
        save("no-salary-2", null, null);
        mockMvc.perform(get("/api/vacancies").param("sort", "salaryFrom,desc"))
                .andExpect(jsonPath("$.content[*].title",
                        contains("big", "medium", "small", "no-salary-2", "no-salary")));
    }

    @Test
    void sortingByFieldsOutsideTheContractIsRejected() throws Exception {
        for (String property : List.of("lastSeenAt", "externalId", "description", "id", "salaryTo")) {
            mockMvc.perform(get("/api/vacancies").param("sort", property + ",desc"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.error").value("Unknown sort property '" + property + "'"));
        }
    }

    @Test
    void contractFieldsCanBeSortedInBothDirections() throws Exception {
        mockMvc.perform(get("/api/vacancies").param("sort", "publishedAt,asc"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].title", contains("medium", "small", "no-salary", "big")));
    }

    private void save(String title, Integer salaryFrom, Instant publishedAt) {
        Vacancy vacancy = new Vacancy();
        vacancy.setSource(VacancySource.HH);
        vacancy.setExternalId(title);
        vacancy.setTitle(title);
        vacancy.setUrl("https://hh.kz/vacancy/" + title);
        vacancy.setSalaryFrom(salaryFrom);
        vacancy.setPublishedAt(publishedAt);
        vacancy.setLastSeenAt(Instant.now());
        repository.save(vacancy);
    }
}
