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
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.time.Instant;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Правила ввода из задачи B8: пароль в байтах, email без учёта регистра, jobUrl, пустая компания. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class InputRulesIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private VacancyRepository vacancyRepository;

    @Test
    void passwordLimitIs72BytesNotCharacters() throws Exception {
        // 36 русских букв = 72 байта — можно; 37 = 74 байта — нельзя.
        register("cyr36@test.com", "Almas", "ж".repeat(36)).andExpect(status().isCreated());
        register("cyr37@test.com", "Almas", "ж".repeat(37))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.password").exists());
        // 72 латинские буквы = 72 байта — можно.
        register("lat72@test.com", "Almas", "a".repeat(72)).andExpect(status().isCreated());
    }

    @Test
    void usernameAndEmailLengthAreLimited() throws Exception {
        register("long@test.com", "A".repeat(101), "password123")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.username").exists());
        register("a".repeat(250) + "@test.com", "Almas", "password123")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.email").exists());
    }

    @Test
    void emailIsStoredTrimmedInLowerCase() throws Exception {
        register("  Mixed.Case@Test.COM ", "Almas", "password123")
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("mixed.case@test.com"));

        login("MIXED.CASE@test.com", "password123").andExpect(status().isOk());
        register("mixed.case@TEST.com", "Other", "password123").andExpect(status().isConflict());
    }

    @Test
    void jobUrlMustBeHttpOrHttps() throws Exception {
        String token = token("urls@test.com");

        for (String bad : new String[]{"javascript:alert(1)", "JavaScript:alert(1)", "data:text/html,x", "ftp://x.kz", "example.com"}) {
            createApplication(token, "\"" + bad + "\"")
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.jobUrl").exists());
        }
        createApplication(token, "\"HTTPS://hh.kz/vacancy/1\"").andExpect(status().isCreated());
        createApplication(token, "\"http://example.com\"").andExpect(status().isCreated());
        createApplication(token, "\"\"").andExpect(status().isCreated()).andExpect(jsonPath("$.jobUrl").isEmpty());
    }

    @Test
    void applicationFromVacancyWithoutCompanyCanBeCreatedAndEdited() throws Exception {
        String token = token("nocompany@test.com");
        Vacancy vacancy = saveVacancyWithoutCompany();

        String created = mockMvc.perform(post("/api/applications").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vacancyId\": %d}".formatted(vacancy.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.companyName").isEmpty())
                .andReturn().getResponse().getContentAsString();
        Number id = JsonPath.read(created, "$.id");

        mockMvc.perform(put("/api/applications/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jobTitle\": \"Java Dev\", \"appliedDate\": \"2026-12-01\", \"status\": \"INTERVIEW\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.companyName").isEmpty())
                .andExpect(jsonPath("$.status").value("INTERVIEW"));

        // Даже когда вакансию удалили (vacancyId стал null), отклик без компании можно менять.
        vacancyRepository.deleteById(vacancy.getId());
        mockMvc.perform(put("/api/applications/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jobTitle\": \"Java Dev\", \"appliedDate\": \"2026-12-01\", \"status\": \"OFFER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.vacancyId").isEmpty());
    }

    @Test
    void manualApplicationStillNeedsCompanyInPostAndPut() throws Exception {
        String token = token("manual@test.com");
        String created = createApplication(token, "null").andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        Number id = JsonPath.read(created, "$.id");

        mockMvc.perform(put("/api/applications/" + id).header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyName\": \" \", \"jobTitle\": \"J\", \"appliedDate\": \"2026-12-01\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.companyName").exists());
    }

    private ResultActions createApplication(String token, String jobUrlJson) throws Exception {
        return mockMvc.perform(post("/api/applications").header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"companyName\":\"Kaspi\",\"jobTitle\":\"J\",\"appliedDate\":\"2026-12-01\",\"jobUrl\":%s}"
                        .formatted(jobUrlJson)));
    }

    private Vacancy saveVacancyWithoutCompany() {
        Vacancy vacancy = new Vacancy();
        vacancy.setSource(VacancySource.REMOTIVE);
        vacancy.setExternalId("no-company");
        vacancy.setTitle("Java Developer");
        vacancy.setUrl("https://remotive.com/job/1");
        vacancy.setLastSeenAt(Instant.now());
        return vacancyRepository.save(vacancy);
    }

    private ResultActions register(String email, String username, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/register")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"username\":\"%s\",\"password\":\"%s\"}".formatted(email, username, password)));
    }

    private ResultActions login(String email, String password) throws Exception {
        return mockMvc.perform(post("/api/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password)));
    }

    private String token(String email) throws Exception {
        String response = register(email, "Almas", "password123").andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.token");
    }
}
