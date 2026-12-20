package com.almas.jobflow;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Import;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Ошибки через настоящий HTTP-сервер (а не MockMvc): только так видна пересылка
 * ошибки на внутренний адрес /error, из-за которой раньше всё превращалось в 401.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
@Import(ErrorResponsesIntegrationTest.FailingController.class)
class ErrorResponsesIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    @LocalServerPort
    private int port;

    private final HttpClient http = HttpClient.newHttpClient();

    private String token;

    @BeforeEach
    void registerUser() throws Exception {
        String email = "user" + System.nanoTime() + "@test.com";
        HttpResponse<String> response = send(HttpRequest.newBuilder(uri("/api/auth/register"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("""
                        {"email":"%s","username":"user","password":"password123"}
                        """.formatted(email))));
        token = JsonPath.read(response.body(), "$.token");
    }

    @Test
    void unknownAddressIsNotFound() throws Exception {
        HttpResponse<String> response = send(authorized("/api/nothing").GET());

        assertThat(response.statusCode()).isEqualTo(404);
        assertThat(errorOf(response)).isEqualTo("Not Found");
    }

    @Test
    void unknownAddressInPublicAreaIsNotFoundWithoutToken() throws Exception {
        HttpResponse<String> response = send(HttpRequest.newBuilder(uri("/api/vacancies/1/nothing")).GET());

        assertThat(response.statusCode()).isEqualTo(404);
        assertThat(errorOf(response)).isEqualTo("Not Found");
    }

    @Test
    void wrongMethodIsMethodNotAllowedWithAllowHeader() throws Exception {
        HttpResponse<String> response = send(authorized("/api/applications/1")
                .method("PATCH", HttpRequest.BodyPublishers.noBody()));

        assertThat(response.statusCode()).isEqualTo(405);
        assertThat(errorOf(response)).isEqualTo("Method Not Allowed");
        assertThat(response.headers().firstValue("Allow")).hasValueSatisfying(allow ->
                assertThat(allow).contains("GET", "PUT", "DELETE"));
    }

    @Test
    void unexpectedErrorIsInternalServerErrorWithoutDetails() throws Exception {
        HttpResponse<String> response = send(authorized("/api/test/fail").GET());

        assertThat(response.statusCode()).isEqualTo(500);
        assertThat(errorOf(response)).isEqualTo("Internal Server Error");
        // Подробности ошибки (текст исключения, стек) наружу не уходят.
        assertThat(response.body()).doesNotContain("secret details", "Exception", "trace");
    }

    @Test
    void requestRejectedByFirewallIsBadRequest() throws Exception {
        // %2e%2e = "..": Spring Security отклоняет такие адреса как попытку выйти из папки.
        HttpResponse<String> response = send(authorized("/api/vacancies/%2e%2e/applications").GET());

        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(errorOf(response)).isEqualTo("Bad Request");
    }

    @Test
    void brokenJsonIsBadRequest() throws Exception {
        HttpResponse<String> response = send(authorized("/api/applications")
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{broken")));

        assertThat(response.statusCode()).isEqualTo(400);
        assertThat(errorOf(response)).isEqualTo("Invalid request body");
    }

    @Test
    void missingTokenIsStillUnauthorized() throws Exception {
        HttpResponse<String> response = send(HttpRequest.newBuilder(uri("/api/applications")).GET());

        assertThat(response.statusCode()).isEqualTo(401);
    }

    private HttpRequest.Builder authorized(String path) {
        return HttpRequest.newBuilder(uri(path)).header("Authorization", "Bearer " + token);
    }

    private URI uri(String path) {
        return URI.create("http://localhost:" + port + path);
    }

    private HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private static String errorOf(HttpResponse<String> response) {
        return JsonPath.read(response.body(), "$.error");
    }

    /** Эндпоинт только для теста: имитирует неожиданную ошибку в коде. */
    @TestConfiguration
    @RestController
    static class FailingController {
        @GetMapping("/api/test/fail")
        String fail() {
            throw new IllegalStateException("secret details");
        }
    }
}
