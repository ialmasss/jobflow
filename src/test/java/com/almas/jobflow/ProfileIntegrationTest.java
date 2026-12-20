package com.almas.jobflow;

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

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Профиль GET/PUT /api/me на настоящей базе (миграция V3). */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class ProfileIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @Autowired
    private MockMvc mockMvc;

    @Test
    void newUserHasEmptyProfileWithRussianLanguage() throws Exception {
        String token = register("new@test.com", "Almas");

        mockMvc.perform(get("/api/me").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("new@test.com"))
                .andExpect(jsonPath("$.username").value("Almas"))
                .andExpect(jsonPath("$.direction").isEmpty())
                .andExpect(jsonPath("$.skills", empty()))
                .andExpect(jsonPath("$.language").value("ru"))
                .andExpect(jsonPath("$.password").doesNotExist());
    }

    @Test
    void updateSavesProfileAndCleansSkills() throws Exception {
        String token = register("full@test.com", "Almas");

        mockMvc.perform(put("/api/me").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":" Almas Z ","direction":"BACKEND","level":"STUDENT","city":"Алматы",
                                 "skills":["Java"," Spring ","java","PostgreSQL"],
                                 "githubUrl":"https://github.com/almas","linkedinUrl":"https://kz.linkedin.com/in/almas",
                                 "language":"kk"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("Almas Z"))
                .andExpect(jsonPath("$.skills", contains("Java", "Spring", "PostgreSQL")));

        // Значения сохранились в базе, а не только вернулись в ответе.
        mockMvc.perform(get("/api/me").header("Authorization", "Bearer " + token))
                .andExpect(jsonPath("$.direction").value("BACKEND"))
                .andExpect(jsonPath("$.level").value("STUDENT"))
                .andExpect(jsonPath("$.city").value("Алматы"))
                .andExpect(jsonPath("$.skills", contains("Java", "Spring", "PostgreSQL")))
                .andExpect(jsonPath("$.githubUrl").value("https://github.com/almas"))
                .andExpect(jsonPath("$.linkedinUrl").value("https://kz.linkedin.com/in/almas"))
                .andExpect(jsonPath("$.language").value("kk"));

        // PUT — полная замена: пропущенные поля очищаются, а язык без значения остаётся прежним.
        mockMvc.perform(put("/api/me").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"Almas","skills":["Kotlin"],"githubUrl":""}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.direction").isEmpty())
                .andExpect(jsonPath("$.city").isEmpty())
                .andExpect(jsonPath("$.githubUrl").isEmpty())
                .andExpect(jsonPath("$.skills", contains("Kotlin")))
                .andExpect(jsonPath("$.language").value("kk"));
    }

    @Test
    void invalidFieldsReturnFieldErrors() throws Exception {
        String token = register("bad@test.com", "Almas");

        mockMvc.perform(put("/api/me").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"","githubUrl":"javascript:alert(1)",
                                 "linkedinUrl":"https://evil.com/linkedin.com/x","language":"de"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.username").exists())
                .andExpect(jsonPath("$.githubUrl").exists())
                .andExpect(jsonPath("$.linkedinUrl").exists())
                .andExpect(jsonPath("$.language").exists());
    }

    @Test
    void unknownEnumValueReturnsBadRequest() throws Exception {
        String token = register("enum@test.com", "Almas");

        mockMvc.perform(put("/api/me").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"Almas","level":"GURU"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Invalid request body"));
    }

    @Test
    void profileRequiresToken() throws Exception {
        mockMvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
    }

    private String register(String email, String username) throws Exception {
        String response = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","username":"%s","password":"password123"}
                                """.formatted(email, username)))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(response, "$.token");
    }
}
