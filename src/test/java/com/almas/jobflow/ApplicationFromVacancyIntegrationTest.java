package com.almas.jobflow;

import com.almas.jobflow.model.Vacancy;
import com.almas.jobflow.model.VacancySource;
import com.almas.jobflow.repository.VacancyRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.time.Instant;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** S06 «Добавить в трекер»: отклик из вакансии (миграция V4). */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class ApplicationFromVacancyIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private VacancyRepository vacancyRepository;

    @Test
    void addingVacancyToTrackerCopiesItsDataAndOnlyOnce() throws Exception {
        String token = register("alice@test.com");
        Vacancy vacancy = saveVacancy("1", "Java Developer", "Kaspi", "https://hh.kz/vacancy/1");

        mockMvc.perform(post("/api/applications").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vacancyId\": %d}".formatted(vacancy.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.vacancyId").value(vacancy.getId()))
                .andExpect(jsonPath("$.companyName").value("Kaspi"))
                .andExpect(jsonPath("$.jobTitle").value("Java Developer"))
                .andExpect(jsonPath("$.jobUrl").value("https://hh.kz/vacancy/1"))
                .andExpect(jsonPath("$.status").value("APPLIED"))
                .andExpect(jsonPath("$.appliedDate").isNotEmpty());

        mockMvc.perform(post("/api/applications").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vacancyId\": %d}".formatted(vacancy.getId())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("Vacancy already in tracker"));

        // Другой пользователь может добавить ту же вакансию в свой трекер.
        String bobToken = register("bob@test.com");
        mockMvc.perform(post("/api/applications").header("Authorization", "Bearer " + bobToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vacancyId\": %d}".formatted(vacancy.getId())))
                .andExpect(status().isCreated());
    }

    @Test
    void valuesFromRequestWinOverVacancy() throws Exception {
        String token = register("carol@test.com");
        Vacancy vacancy = saveVacancy("2", "Backend Engineer", "Kolesa", "https://hh.kz/vacancy/2");

        mockMvc.perform(post("/api/applications").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"vacancyId": %d, "jobTitle": "Junior Backend", "status": "INTERVIEW",
                                 "appliedDate": "2026-12-01"}
                                """.formatted(vacancy.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.companyName").value("Kolesa"))
                .andExpect(jsonPath("$.jobTitle").value("Junior Backend"))
                .andExpect(jsonPath("$.status").value("INTERVIEW"))
                .andExpect(jsonPath("$.appliedDate").value("2026-12-01"));
    }

    @Test
    void unknownVacancyReturnsNotFound() throws Exception {
        String token = register("dave@test.com");

        mockMvc.perform(post("/api/applications").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vacancyId\": 999999}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Vacancy not found"));
    }

    @Test
    void applicationSurvivesWhenVacancyIsDeleted() throws Exception {
        String token = register("erin@test.com");
        Vacancy vacancy = saveVacancy("3", "QA Engineer", "Halyk", "https://hh.kz/vacancy/3");

        String response = mockMvc.perform(post("/api/applications").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vacancyId\": %d}".formatted(vacancy.getId())))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        Number applicationId = JsonPath.read(response, "$.id");

        // Так импорт удаляет устаревшие вакансии.
        vacancyRepository.deleteById(vacancy.getId());

        mockMvc.perform(get("/api/applications/" + applicationId).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.vacancyId").isEmpty())
                .andExpect(jsonPath("$.companyName").value("Halyk"));
    }

    @Test
    void manualApplicationStillRequiresFields() throws Exception {
        String token = register("frank@test.com");

        mockMvc.perform(post("/api/applications").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"notes\": \"x\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.companyName").exists())
                .andExpect(jsonPath("$.jobTitle").exists())
                .andExpect(jsonPath("$.appliedDate").exists());
    }

    @Test
    void brokenJsonReturnsBadRequestInsteadOfUnauthorized() throws Exception {
        String token = register("grace@test.com");

        mockMvc.perform(post("/api/applications").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{broken"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Invalid request body"));
    }

    private Vacancy saveVacancy(String externalId, String title, String company, String url) {
        Vacancy vacancy = new Vacancy();
        vacancy.setSource(VacancySource.HH);
        vacancy.setExternalId(externalId);
        vacancy.setTitle(title);
        vacancy.setCompanyName(company);
        vacancy.setUrl(url);
        vacancy.setLastSeenAt(Instant.now());
        return vacancyRepository.save(vacancy);
    }

    private String register(String email) throws Exception {
        String response = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","username":"user","password":"password123"}
                                """.formatted(email)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.token");
    }
}
