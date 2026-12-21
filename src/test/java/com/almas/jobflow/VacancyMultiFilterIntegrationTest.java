package com.almas.jobflow;

import com.almas.jobflow.model.ExperienceLevel;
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

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasKey;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** B9: несколько city и experience в поиске (ИЛИ внутри, И между) и число вакансий по городам. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class VacancyMultiFilterIntegrationTest {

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
        save("almaty-junior", "Алматы", ExperienceLevel.NO_EXPERIENCE);
        save("almaty-middle", "Алматы", ExperienceLevel.BETWEEN_1_AND_3);
        save("almaty-senior", "Алматы", ExperienceLevel.MORE_THAN_6);
        save("astana-junior", "Астана", ExperienceLevel.NO_EXPERIENCE);
        save("astana-middle", "Астана", ExperienceLevel.BETWEEN_1_AND_3);
        save("shymkent-middle", "Шымкент", ExperienceLevel.BETWEEN_1_AND_3);
        save("remote", null, null);
    }

    @Test
    void singleCityWorksAsBefore() throws Exception {
        mockMvc.perform(get("/api/vacancies").param("city", "Астана"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].title", containsInAnyOrder("astana-junior", "astana-middle")));
    }

    @Test
    void repeatedCityMeansAnyOfThem() throws Exception {
        mockMvc.perform(get("/api/vacancies").param("city", "Астана", "шымкент"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].title",
                        containsInAnyOrder("astana-junior", "astana-middle", "shymkent-middle")));
    }

    @Test
    void singleExperienceWorksAsBefore() throws Exception {
        mockMvc.perform(get("/api/vacancies").param("experience", "NO_EXPERIENCE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].title", containsInAnyOrder("almaty-junior", "astana-junior")));
    }

    @Test
    void repeatedExperienceMeansAnyOfThem() throws Exception {
        mockMvc.perform(get("/api/vacancies").param("experience", "NO_EXPERIENCE", "MORE_THAN_6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].title",
                        containsInAnyOrder("almaty-junior", "almaty-senior", "astana-junior")));
    }

    @Test
    void cityAndExperienceAreCombinedWithAnd() throws Exception {
        // (Алматы ИЛИ Астана) И (без опыта ИЛИ 1–3 года)
        mockMvc.perform(get("/api/vacancies")
                        .param("city", "Алматы", "Астана")
                        .param("experience", "NO_EXPERIENCE", "BETWEEN_1_AND_3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.totalElements").value(4))
                .andExpect(jsonPath("$.content[*].title", containsInAnyOrder(
                        "almaty-junior", "almaty-middle", "astana-junior", "astana-middle")));
    }

    @Test
    void emptyValuesAreIgnoredAsBefore() throws Exception {
        mockMvc.perform(get("/api/vacancies").param("city", "").param("experience", ""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page.totalElements").value(7));
        mockMvc.perform(get("/api/vacancies").param("city", "", "Шымкент"))
                .andExpect(jsonPath("$.content[*].title", containsInAnyOrder("shymkent-middle")));
    }

    @Test
    void unknownExperienceInListIsBadRequest() throws Exception {
        mockMvc.perform(get("/api/vacancies").param("experience", "NO_EXPERIENCE", "GURU"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$", hasKey("experience")));
        mockMvc.perform(get("/api/vacancies").param("experience", "GURU"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$", hasKey("experience")));
    }

    @Test
    void cityCountsAreSortedByCountThenName() throws Exception {
        mockMvc.perform(get("/api/vacancies/cities/counts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].city").value("Алматы"))
                .andExpect(jsonPath("$[0].count").value(3))
                .andExpect(jsonPath("$[1].city").value("Астана"))
                .andExpect(jsonPath("$[1].count").value(2))
                .andExpect(jsonPath("$[2].city").value("Шымкент"))
                .andExpect(jsonPath("$[2].count").value(1));
    }

    @Test
    void oldCitiesEndpointKeepsItsFormat() throws Exception {
        mockMvc.perform(get("/api/vacancies/cities"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0]").value("Алматы"))
                .andExpect(jsonPath("$.length()").value(3));
    }

    private void save(String title, String city, ExperienceLevel experience) {
        Vacancy vacancy = new Vacancy();
        vacancy.setSource(VacancySource.HH);
        vacancy.setExternalId(title);
        vacancy.setTitle(title);
        vacancy.setUrl("https://hh.kz/vacancy/" + title);
        vacancy.setCity(city);
        vacancy.setRemote(city == null);
        vacancy.setExperience(experience);
        vacancy.setLastSeenAt(Instant.now());
        repository.save(vacancy);
    }
}
