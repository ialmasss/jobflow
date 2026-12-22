package com.almas.jobflow;

import com.almas.jobflow.model.ExperienceLevel;
import com.almas.jobflow.model.Vacancy;
import com.almas.jobflow.model.VacancySource;
import com.almas.jobflow.repository.VacancyRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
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
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.aMapWithSize;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * QA: раздел вакансий по договору docs/api.md (GET /api/vacancies, /{id}, ошибки 400/404).
 * Проверяем не только коды, но и тела ответов — именно по ним пишет код фронтенд.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class VacancyQaIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private VacancyRepository repository;

    @BeforeEach
    void cleanDatabase() {
        repository.deleteAll();
    }

    // ------------------------------------------------------------------ фильтры

    @Nested
    class Filters {

        @BeforeEach
        void data() {
            save("java-almaty", v -> {
                v.setTitle("Java Разработчик");
                v.setCompanyName("Kaspi");
                v.setCity("Алматы");
                v.setSkills("java, spring");
                v.setSalaryFrom(400000);
                v.setSalaryTo(600000);
                v.setSalaryCurrency("KZT");
                v.setExperience(ExperienceLevel.BETWEEN_1_AND_3);
            });
            save("front-astana", v -> {
                v.setTitle("Frontend Developer");
                v.setCompanyName("Halyk");
                v.setCity("Астана");
                v.setSkills("react");
                v.setSalaryFrom(300000);
                v.setSalaryCurrency("KZT");
                v.setExperience(ExperienceLevel.NO_EXPERIENCE);
            });
            save("remote-go", v -> {
                v.setSource(VacancySource.REMOTIVE);
                v.setTitle("Go Engineer 100% remote");
                v.setCompanyName("YNAB");
                v.setRemote(true);
                v.setSkills("go, sql");
                v.setSalaryText("$75k - $95k");
            });
        }

        @Test
        void qSearchesTitleCompanyAndSkills() throws Exception {
            expectTitles("q", "kaspi", "Java Разработчик");          // компания
            expectTitles("q", "REACT", "Frontend Developer");        // навык, другой регистр
            expectTitles("q", "engineer", "Go Engineer 100% remote"); // название
        }

        @Test
        void qIsCaseInsensitiveForCyrillic() throws Exception {
            expectTitles("q", "РАЗРАБОТЧИК", "Java Разработчик");
        }

        @Test
        void qTreatsPercentAndUnderscoreLiterally() throws Exception {
            expectTitles("q", "100%", "Go Engineer 100% remote");
            expectTitles("q", "_");  // ни у кого нет "_" — должно быть пусто, а не «всё»
        }

        @Test
        void blankQIsIgnored() throws Exception {
            mockMvc.perform(get("/api/vacancies").param("q", "   "))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.content", hasSize(3)));
        }

        @Test
        void cityIsExactCaseInsensitiveAndTrimmed() throws Exception {
            expectTitles("city", "АЛМАТЫ", "Java Разработчик");
            expectTitles("city", "  Алматы ", "Java Разработчик");
            expectTitles("city", "Алма"); // частичное совпадение не подходит
        }

        @Test
        void remoteFalseReturnsOnlyOfficeVacancies() throws Exception {
            mockMvc.perform(get("/api/vacancies").param("remote", "false"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.content[*].title",
                            containsInAnyOrder("Java Разработчик", "Frontend Developer")));
        }

        @Test
        void experienceAndSourceFilters() throws Exception {
            expectTitles("experience", "NO_EXPERIENCE", "Frontend Developer");
            expectTitles("source", "REMOTIVE", "Go Engineer 100% remote");
        }

        @Test
        void salaryFromUsesSalaryToOrSalaryFromAndDropsVacanciesWithoutNumbers() throws Exception {
            // 600000 у java (по salaryTo), 300000 у front (только salaryFrom), у remote чисел нет
            expectTitles("salaryFrom", "300000", "Java Разработчик", "Frontend Developer");
            expectTitles("salaryFrom", "600000", "Java Разработчик"); // граница включительно
            expectTitles("salaryFrom", "600001");
        }

        @Test
        void filtersAreCombinedWithAnd() throws Exception {
            mockMvc.perform(get("/api/vacancies")
                            .param("q", "java").param("city", "Алматы").param("remote", "false")
                            .param("experience", "BETWEEN_1_AND_3"))
                    .andExpect(jsonPath("$.content[*].title", containsInAnyOrder("Java Разработчик")));

            mockMvc.perform(get("/api/vacancies").param("q", "java").param("city", "Астана"))
                    .andExpect(jsonPath("$.content", empty()));
        }

        @Test
        void citiesAreSortedAndWithoutNulls() throws Exception {
            mockMvc.perform(get("/api/vacancies/cities"))
                    .andExpect(status().isOk())
                    .andExpect(content().json("[\"Алматы\",\"Астана\"]", true));
        }

        private void expectTitles(String param, String value, String... titles) throws Exception {
            mockMvc.perform(get("/api/vacancies").param(param, value))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.content[*].title", containsInAnyOrder((Object[]) titles)))
                    .andExpect(jsonPath("$.page.totalElements").value(titles.length));
        }
    }

    // ------------------------------------------------------------------ формат ответа и страницы

    @Nested
    class ResponseShape {

        @Test
        void listItemHasAllFieldsWithNullsAndNoDescription() throws Exception {
            save("bare", v -> v.setTitle("Bare"));

            mockMvc.perform(get("/api/vacancies"))
                    .andExpect(status().isOk())
                    // 17 полей «вакансии» без description; null-поля всё равно присутствуют
                    .andExpect(jsonPath("$.content[0]", aMapWithSize(17)))
                    .andExpect(jsonPath("$.content[0]", not(hasKey("description"))))
                    .andExpect(jsonPath("$.content[0]", hasKey("companyName")))
                    .andExpect(jsonPath("$.content[0]", hasKey("city")))
                    .andExpect(jsonPath("$.content[0].skills", empty()))
                    .andExpect(jsonPath("$.content[0].remote").value(false))
                    .andExpect(jsonPath("$.content[0].publishedAt").value("2026-12-17T10:00:00Z"))
                    .andExpect(jsonPath("$.page.size").value(20))
                    .andExpect(jsonPath("$.page.number").value(0))
                    .andExpect(jsonPath("$.page.totalElements").value(1))
                    .andExpect(jsonPath("$.page.totalPages").value(1));
        }

        @Test
        void detailsHasDescriptionAndAllFields() throws Exception {
            Long id = save("full", v -> {
                v.setTitle("Full");
                v.setDescription("Абзац 1\n\n• пункт");
                v.setSkills("java, , spring ");
            });

            mockMvc.perform(get("/api/vacancies/" + id))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", aMapWithSize(18)))
                    .andExpect(jsonPath("$.id").value(id))
                    .andExpect(jsonPath("$.source").value("HH"))
                    .andExpect(jsonPath("$.description").value("Абзац 1\n\n• пункт"))
                    .andExpect(jsonPath("$.skills", hasSize(2)))
                    .andExpect(jsonPath("$.url").value("https://hh.kz/vacancy/full"))
                    .andExpect(jsonPath("$.publishedAt", endsWith("Z")));
        }

        @Test
        void sizeIsCappedAt100() throws Exception {
            for (int i = 0; i < 101; i++) {
                save("v" + i, v -> { });
            }
            mockMvc.perform(get("/api/vacancies").param("size", "500"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.content", hasSize(100)))
                    .andExpect(jsonPath("$.page.size").value(100))
                    .andExpect(jsonPath("$.page.totalPages").value(2));
        }

        @Test
        void pageAfterLastIsEmpty() throws Exception {
            save("only", v -> { });
            mockMvc.perform(get("/api/vacancies").param("page", "5"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.content", empty()))
                    .andExpect(jsonPath("$.page.number").value(5))
                    .andExpect(jsonPath("$.page.totalElements").value(1));
        }

        /**
         * Пользователь листает список страницами. У многих вакансий одинаковое значение
         * в поле сортировки (одна дата, нет зарплаты у всех вакансий Remotive).
         * Каждая вакансия должна встретиться ровно один раз — без повторов и пропусков.
         */
        @Test
        void paginationWithEqualSortValuesHasNoDuplicatesOrGaps() throws Exception {
            int total = 300;
            for (int i = 0; i < total; i++) {
                save("same-" + i, v -> v.setSalaryFrom(null));
            }
            for (String sort : List.of("publishedAt,desc", "salaryFrom,desc", "publishedAt,asc", "salaryFrom,asc")) {
                List<Integer> seen = new ArrayList<>();
                int size = 7;
                for (int page = 0; page * size < total; page++) {
                    String json = mockMvc.perform(get("/api/vacancies")
                                    .param("sort", sort)
                                    .param("size", String.valueOf(size))
                                    .param("page", String.valueOf(page)))
                            .andExpect(status().isOk())
                            .andReturn().getResponse().getContentAsString();
                    seen.addAll(JsonPath.read(json, "$.content[*].id"));
                }
                Set<Integer> unique = new HashSet<>(seen);
                assertThat(unique)
                        .as("sort=%s: повторов %d, всего уникальных %d из %d",
                                sort, seen.size() - unique.size(), unique.size(), total)
                        .hasSize(total);
            }
        }
    }

    // ------------------------------------------------------------------ ошибки

    @Nested
    class Errors {

        @Test
        void unknownIdIs404WithJsonBody() throws Exception {
            for (String id : List.of("999999", "0", "-1")) {
                mockMvc.perform(get("/api/vacancies/" + id))
                        .andExpect(status().isNotFound())
                        .andExpect(content().json("{\"error\":\"Vacancy not found\"}", true));
            }
        }

        @Test
        void nonNumericIdIs400() throws Exception {
            for (String id : List.of("abc", "1.5", "99999999999999999999")) {
                mockMvc.perform(get("/api/vacancies/" + id))
                        .andExpect(status().isBadRequest())
                        .andExpect(content().json("{\"error\":\"Invalid value for parameter 'id'\"}", true));
            }
        }

        @Test
        void invalidFilterValuesAre400WithFieldKey() throws Exception {
            expectFieldError("remote", "abc");
            expectFieldError("experience", "GURU");
            expectFieldError("source", "LINKEDIN");
            expectFieldError("salaryFrom", "lots");
            expectFieldError("salaryFrom", "99999999999");
        }

        @Test
        void unknownSortPropertyIs400WithMessage() throws Exception {
            mockMvc.perform(get("/api/vacancies").param("sort", "abc,desc"))
                    .andExpect(status().isBadRequest())
                    .andExpect(content().json("{\"error\":\"Unknown sort property 'abc'\"}", true));
        }

        /** После B7: сортировать можно только по полям из договора (publishedAt, salaryFrom). */
        @Test
        void sortByFieldsOutsideContractIs400() throws Exception {
            for (String field : List.of("lastSeenAt", "externalId", "description", "salaryTo", "id")) {
                mockMvc.perform(get("/api/vacancies").param("sort", field + ",asc"))
                        .andExpect(status().isBadRequest())
                        .andExpect(content().json("{\"error\":\"Unknown sort property '" + field + "'\"}", true));
            }
        }

        @Test
        void badOrExpiredTokenDoesNotBreakPublicList() throws Exception {
            // Фронтенд может прислать старый токен — публичный список всё равно должен открыться.
            mockMvc.perform(get("/api/vacancies").header("Authorization", "Bearer not-a-jwt"))
                    .andExpect(status().isOk());
            mockMvc.perform(get("/api/vacancies/999999").header("Authorization", "Bearer not-a-jwt"))
                    .andExpect(status().isNotFound());
        }

        @Test
        void postWithoutTokenIs401() throws Exception {
            mockMvc.perform(post("/api/vacancies"))
                    .andExpect(status().isUnauthorized());
        }

        private void expectFieldError(String param, String value) throws Exception {
            mockMvc.perform(get("/api/vacancies").param(param, value))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$", aMapWithSize(1)))
                    .andExpect(jsonPath("$", hasKey(param)));
        }
    }

    // ------------------------------------------------------------------ данные

    private Long save(String externalId, Consumer<Vacancy> customize) {
        Vacancy v = new Vacancy();
        v.setSource(VacancySource.HH);
        v.setExternalId(externalId);
        v.setTitle(externalId);
        v.setUrl("https://hh.kz/vacancy/" + externalId);
        v.setPublishedAt(Instant.parse("2026-12-17T10:00:00Z"));
        v.setLastSeenAt(Instant.now());
        customize.accept(v);
        return repository.save(v).getId();
    }
}
