package com.almas.jobflow;

import com.almas.jobflow.model.Vacancy;
import com.almas.jobflow.model.VacancySource;
import com.almas.jobflow.repository.VacancyRepository;
import com.almas.jobflow.security.JwtUtil;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * QA (задачи Q2, Q3): весь закрытый API по договору docs/api.md —
 * регистрация и вход, токены, трекер (CRUD, чужие отклики, создание из вакансии),
 * профиль /api/me, коды 400/401/404/405/409.
 *
 * Запросы идут через настоящий HTTP-сервер — так же, как их будет слать фронтенд.
 * Каждая проверка — отдельный тест, чтобы по имени упавшего теста было видно, что сломано.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Testcontainers
class ApiQaIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:17");

    /** Тот же секрет, что в src/test/resources/application.properties — для «просроченного» токена. */
    private static final String TEST_SECRET = "test-only-secret-test-only-secret-test-only-123456";

    @LocalServerPort
    private int port;

    @Autowired
    private VacancyRepository vacancyRepository;

    private final HttpClient http = HttpClient.newHttpClient();

    private String token;

    @BeforeEach
    void registerDefaultUser() throws Exception {
        token = register(uniqueEmail(), "Almas", "password123");
    }

    // =====================================================================
    // Регистрация
    // =====================================================================

    @Test
    void register_returns201WithTokenEmailAndUsername() throws Exception {
        String email = uniqueEmail();
        HttpResponse<String> r = post("/api/auth/register", null,
                "{\"email\":\"%s\",\"username\":\"Aru\",\"password\":\"password123\"}".formatted(email));

        assertThat(r.statusCode()).isEqualTo(201);
        Map<String, Object> body = JsonPath.read(r.body(), "$");
        assertThat(body).containsOnlyKeys("token", "email", "username");
        assertThat(body).containsEntry("email", email).containsEntry("username", "Aru");
        // токен сразу работает
        assertThat(get("/api/me", (String) body.get("token")).statusCode()).isEqualTo(200);
    }

    @Test
    void register_invalidFields_returnOnlyFieldErrors() throws Exception {
        HttpResponse<String> r = post("/api/auth/register", null,
                "{\"email\":\"not-an-email\",\"username\":\"  \",\"password\":\"short\"}");

        assertThat(r.statusCode()).isEqualTo(400);
        Map<String, Object> body = JsonPath.read(r.body(), "$");
        assertThat(body).containsOnlyKeys("email", "username", "password");
    }

    @Test
    void register_passwordLengthBoundaries_8to72() throws Exception {
        assertThat(registerStatus("a".repeat(7))).isEqualTo(400);
        assertThat(registerStatus("a".repeat(8))).isEqualTo(201);
        assertThat(registerStatus("a".repeat(72))).isEqualTo(201);
        assertThat(registerStatus("a".repeat(73))).isEqualTo(400);
    }

    /**
     * BUG-004 / R1: пароль не больше 72 байт UTF-8. Кириллическая буква — 2 байта,
     * значит 36 букв (72 байта) — можно, 37 (74 байта) — 400 с ключом password, а не 500.
     */
    @Test
    void register_cyrillicPassword_limitIs72Bytes() throws Exception {
        HttpResponse<String> ok = registerRaw(uniqueEmail(), "Almas", "ж".repeat(36));
        assertThat(ok.statusCode()).as("36 букв: %s", ok.body()).isEqualTo(201);

        HttpResponse<String> tooLong = registerRaw(uniqueEmail(), "Almas", "ж".repeat(37));
        assertThat(tooLong.statusCode()).as("37 букв: %s", tooLong.body()).isEqualTo(400);
        assertThat((Map<String, Object>) JsonPath.read(tooLong.body(), "$")).containsOnlyKeys("password");
    }

    /** Смешанный пароль: 70 латинских (70 байт) + 1 кириллическая (2 байта) = 72 — можно, ещё одна — нельзя. */
    @Test
    void register_mixedPassword_limitIs72Bytes() throws Exception {
        assertThat(registerStatus("a".repeat(70) + "ж")).isEqualTo(201);
        assertThat(registerStatus("a".repeat(71) + "ж")).isEqualTo(400);
    }

    /** BUG-005: имя до 100 символов, длиннее — 400 username, а не 500. */
    @Test
    void register_usernameLimitIs100() throws Exception {
        assertThat(registerRaw(uniqueEmail(), "A".repeat(100), "password123").statusCode()).isEqualTo(201);
        for (int length : List.of(101, 300)) {
            HttpResponse<String> r = registerRaw(uniqueEmail(), "A".repeat(length), "password123");
            assertThat(r.statusCode()).as("%d символов: %s", length, r.body()).isEqualTo(400);
            assertThat((Map<String, Object>) JsonPath.read(r.body(), "$")).containsOnlyKeys("username");
        }
    }

    /** BUG-005 (часть про email): формально правильный email длиннее 255 символов — 400 email, а не 500. */
    @Test
    void register_emailLongerThan255_is400() throws Exception {
        String domain = "b".repeat(63) + "." + "c".repeat(63) + "." + "d".repeat(63);
        String email = "a".repeat(64) + "@" + domain; // 256 символов
        assertThat(email).hasSize(256);

        HttpResponse<String> r = registerRaw(email, "A", "password123");
        assertThat(r.statusCode()).as("ответ: %s", r.body()).isEqualTo(400);
        assertThat((Map<String, Object>) JsonPath.read(r.body(), "$")).containsOnlyKeys("email");
    }

    @Test
    void register_duplicateEmail_is409() throws Exception {
        String email = uniqueEmail();
        register(email, "A", "password123");

        HttpResponse<String> r = registerRaw(email, "B", "password123");
        assertThat(r.statusCode()).isEqualTo(409);
        assertThat(errorOf(r)).isEqualTo("Email already registered");
    }

    /** Пользователь ввёл email с заглавной буквы при регистрации и строчными при входе. */
    @Test
    void email_isCaseInsensitive_forLogin() throws Exception {
        String email = "Case" + System.nanoTime() + "@Test.com";
        register(email, "A", "password123");

        HttpResponse<String> r = post("/api/auth/login", null,
                "{\"email\":\"%s\",\"password\":\"password123\"}".formatted(email.toLowerCase()));
        assertThat(r.statusCode()).as("ответ: %s", r.body()).isEqualTo(200);
        assertThat(JsonPath.<String>read(r.body(), "$.email")).isEqualTo(email.toLowerCase());

        // пробелы по краям и ВЕРХНИЙ регистр тоже не мешают
        HttpResponse<String> upper = post("/api/auth/login", null,
                "{\"email\":\"  %s  \",\"password\":\"password123\"}".formatted(email.toUpperCase()));
        assertThat(upper.statusCode()).as("ответ: %s", upper.body()).isEqualTo(200);
    }

    @Test
    void register_emailIsStoredLowercaseAndTrimmed() throws Exception {
        String email = "Mixed" + System.nanoTime() + "@Test.com";
        HttpResponse<String> r = registerRaw("  " + email + " ", "A", "password123");
        assertThat(r.statusCode()).as("ответ: %s", r.body()).isEqualTo(201);
        assertThat(JsonPath.<String>read(r.body(), "$.email")).isEqualTo(email.toLowerCase());
        String t = JsonPath.read(r.body(), "$.token");
        assertThat(JsonPath.<String>read(get("/api/me", t).body(), "$.email")).isEqualTo(email.toLowerCase());
    }

    @Test
    void email_isCaseInsensitive_forDuplicateCheck() throws Exception {
        String email = "dup" + System.nanoTime() + "@test.com";
        register(email, "A", "password123");

        HttpResponse<String> r = registerRaw(email.toUpperCase(), "B", "password123");
        assertThat(r.statusCode()).as("второй аккаунт на тот же email: %s", r.body()).isEqualTo(409);
    }

    /** Двойной клик по «Зарегистрироваться»: только 201 и 409, без 500. */
    @Test
    void register_sameEmailConcurrently_neverReturns500() throws Exception {
        String email = uniqueEmail();
        List<Integer> statuses = concurrently(10, () -> registerRaw(email, "A", "password123").statusCode());

        assertThat(statuses).as("коды ответов: %s", statuses).containsOnly(201, 409);
        assertThat(statuses).filteredOn(s -> s == 201).hasSize(1);
    }

    // =====================================================================
    // Вход
    // =====================================================================

    @Test
    void login_returns200WithSameShapeAsRegister() throws Exception {
        String email = uniqueEmail();
        register(email, "Aru", "password123");

        HttpResponse<String> r = post("/api/auth/login", null,
                "{\"email\":\"%s\",\"password\":\"password123\"}".formatted(email));
        assertThat(r.statusCode()).isEqualTo(200);
        Map<String, Object> body = JsonPath.read(r.body(), "$");
        assertThat(body).containsOnlyKeys("token", "email", "username");
        assertThat(body).containsEntry("username", "Aru");
    }

    @Test
    void login_wrongPasswordAndUnknownEmail_lookTheSame() throws Exception {
        String email = uniqueEmail();
        register(email, "A", "password123");

        HttpResponse<String> wrongPassword = post("/api/auth/login", null,
                "{\"email\":\"%s\",\"password\":\"wrong-password\"}".formatted(email));
        HttpResponse<String> unknownEmail = post("/api/auth/login", null,
                "{\"email\":\"nobody-%s\",\"password\":\"password123\"}".formatted(email));

        assertThat(wrongPassword.statusCode()).isEqualTo(401);
        assertThat(unknownEmail.statusCode()).isEqualTo(401);
        assertThat(wrongPassword.body()).isEqualTo(unknownEmail.body());
        assertThat(errorOf(wrongPassword)).isEqualTo("Invalid email or password");
    }

    @Test
    void login_blankFields_is400WithFieldErrors() throws Exception {
        HttpResponse<String> r = post("/api/auth/login", null, "{\"email\":\"\",\"password\":\"\"}");
        assertThat(r.statusCode()).isEqualTo(400);
        assertThat((Map<String, Object>) JsonPath.read(r.body(), "$")).containsOnlyKeys("email", "password");
    }

    /** Кто-то вставил в поле пароля длинный текст — это «неверный пароль», а не поломка сервера. */
    @Test
    void login_veryLongPassword_is401NotServerError() throws Exception {
        String email = uniqueEmail();
        register(email, "A", "password123");

        HttpResponse<String> r = post("/api/auth/login", null,
                "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, "x".repeat(100)));
        assertThat(r.statusCode()).as("ответ: %s", r.body()).isEqualTo(401);
    }

    // =====================================================================
    // Токены (401)
    // =====================================================================

    @Test
    void closedEndpoints_withoutToken_are401WithEmptyBody() throws Exception {
        for (String path : List.of("/api/me", "/api/applications", "/api/applications/stats", "/api/applications/1")) {
            HttpResponse<String> r = get(path, null);
            assertThat(r.statusCode()).as(path).isEqualTo(401);
            assertThat(r.body()).as(path).isEmpty();
        }
    }

    @Test
    void badTokens_are401WithEmptyBody() throws Exception {
        String foreignSecret = new JwtUtil("another-secret-another-secret-another-secret-12", 3600000)
                .generateToken("someone@test.com");
        String expired = new JwtUtil(TEST_SECRET, -60000).generateToken("someone@test.com");

        Map<String, String> headers = Map.of(
                "garbage", "Bearer not-a-jwt",
                "foreign secret", "Bearer " + foreignSecret,
                "expired", "Bearer " + expired,
                "no Bearer prefix", token,
                "empty Bearer", "Bearer ");
        for (var entry : headers.entrySet()) {
            HttpResponse<String> r = send(HttpRequest.newBuilder(uri("/api/me"))
                    .header("Authorization", entry.getValue()).GET());
            assertThat(r.statusCode()).as(entry.getKey()).isEqualTo(401);
            assertThat(r.body()).as(entry.getKey()).isEmpty();
        }
    }

    // =====================================================================
    // Трекер: CRUD
    // =====================================================================

    @Test
    void createManual_returns201WithAllFieldsAndDefaults() throws Exception {
        HttpResponse<String> r = post("/api/applications", token, """
                {"companyName":"Kaspi","jobTitle":"Java Intern","jobUrl":"https://example.com/job/1",
                 "appliedDate":"2026-11-20","notes":"Applied via site"}""");

        assertThat(r.statusCode()).isEqualTo(201);
        Map<String, Object> body = JsonPath.read(r.body(), "$");
        assertThat(body).containsOnlyKeys("id", "companyName", "jobTitle", "jobUrl", "status",
                "appliedDate", "interviewDate", "notes", "vacancyId");
        assertThat(body).containsEntry("status", "APPLIED")
                .containsEntry("appliedDate", "2026-11-20")
                .containsEntry("interviewDate", null)
                .containsEntry("vacancyId", null);
    }

    @Test
    void createManual_missingRequiredFields_is400WithThreeKeys() throws Exception {
        HttpResponse<String> r = post("/api/applications", token, "{\"notes\":\"x\"}");
        assertThat(r.statusCode()).isEqualTo(400);
        assertThat((Map<String, Object>) JsonPath.read(r.body(), "$"))
                .containsOnlyKeys("companyName", "jobTitle", "appliedDate");
    }

    @Test
    void create_unreadableBody_is400InvalidRequestBody() throws Exception {
        for (String body : List.of(
                "{broken",
                "{\"companyName\":\"K\",\"jobTitle\":\"J\",\"appliedDate\":\"2026-11-20\",\"status\":\"HIRED\"}",
                "{\"companyName\":\"K\",\"jobTitle\":\"J\",\"appliedDate\":\"20.11.2026\"}",
                "{\"vacancyId\":\"abc\"}",
                "")) {
            HttpResponse<String> r = post("/api/applications", token, body);
            assertThat(r.statusCode()).as(body).isEqualTo(400);
            assertThat(errorOf(r)).as(body).isEqualTo("Invalid request body");
        }
    }

    @Test
    void create_tooLongFields_is400() throws Exception {
        HttpResponse<String> r = post("/api/applications", token, """
                {"companyName":"%s","jobTitle":"J","appliedDate":"2026-11-20","notes":"%s"}"""
                .formatted("K".repeat(256), "n".repeat(2001)));
        assertThat(r.statusCode()).isEqualTo(400);
        assertThat((Map<String, Object>) JsonPath.read(r.body(), "$")).containsOnlyKeys("companyName", "notes");
    }

    /**
     * Ссылка из отклика станет кнопкой на S07/S08. Ссылка «javascript:...» выполнит чужой код
     * при нажатии. В профиле такие ссылки запрещены — в трекере должно быть так же.
     */
    @Test
    void create_javascriptJobUrl_isRejected() throws Exception {
        HttpResponse<String> r = post("/api/applications", token, """
                {"companyName":"K","jobTitle":"J","appliedDate":"2026-11-20","jobUrl":"javascript:alert(document.cookie)"}""");
        assertThat(r.statusCode()).as("ответ: %s", r.body()).isEqualTo(400);
        assertThat((Map<String, Object>) JsonPath.read(r.body(), "$")).containsOnlyKeys("jobUrl");
    }

    /** BUG-007: правило для jobUrl одинаковое в POST и PUT; пустая строка = нет ссылки. */
    @Test
    void jobUrl_onlyHttpOrHttps_inPostAndPut() throws Exception {
        String template = "{\"companyName\":\"K\",\"jobTitle\":\"J\",\"appliedDate\":\"2026-11-20\",\"jobUrl\":\"%s\"}";
        for (String bad : List.of("javascript:alert(1)", "JavaScript:alert(1)", "example.com/job", "ftp://e.com/x",
                "data:text/html,<script>alert(1)</script>")) {
            HttpResponse<String> r = post("/api/applications", token, template.formatted(bad));
            assertThat(r.statusCode()).as("POST %s: %s", bad, r.body()).isEqualTo(400);
            assertThat((Map<String, Object>) JsonPath.read(r.body(), "$")).as(bad).containsOnlyKeys("jobUrl");
        }
        long id = createManual("K", "2026-11-20", "APPLIED");
        HttpResponse<String> put = put("/api/applications/" + id, token, template.formatted("javascript:alert(1)"));
        assertThat(put.statusCode()).as("PUT: %s", put.body()).isEqualTo(400);

        for (String good : List.of("https://hh.kz/vacancy/1", "http://example.com/job")) {
            HttpResponse<String> r = post("/api/applications", token, template.formatted(good));
            assertThat(r.statusCode()).as(good).isEqualTo(201);
            assertThat(JsonPath.<String>read(r.body(), "$.jobUrl")).isEqualTo(good);
        }
        HttpResponse<String> empty = post("/api/applications", token, template.formatted(""));
        assertThat(empty.statusCode()).isEqualTo(201);
        assertThat(JsonPath.<Object>read(empty.body(), "$.jobUrl")).isNull();
    }

    @Test
    void list_defaultsFilterAndSort() throws Exception {
        createManual("A", "2026-11-01", "APPLIED");
        createManual("B", "2026-12-01", "INTERVIEW");
        createManual("C", "2026-10-01", "APPLIED");

        HttpResponse<String> all = get("/api/applications", token);
        assertThat(all.statusCode()).isEqualTo(200);
        assertThat((List<String>) JsonPath.read(all.body(), "$.content[*].companyName")).containsExactly("B", "A", "C");
        assertThat((Integer) JsonPath.read(all.body(), "$.page.size")).isEqualTo(10);
        assertThat((Integer) JsonPath.read(all.body(), "$.page.totalElements")).isEqualTo(3);

        HttpResponse<String> applied = get("/api/applications?status=APPLIED&sort=companyName,asc", token);
        assertThat((List<String>) JsonPath.read(applied.body(), "$.content[*].companyName")).containsExactly("A", "C");
    }

    @Test
    void list_badParams_are400WithMessage() throws Exception {
        HttpResponse<String> badStatus = get("/api/applications?status=FOO", token);
        assertThat(badStatus.statusCode()).isEqualTo(400);
        assertThat(errorOf(badStatus)).isEqualTo("Invalid value for parameter 'status'");

        HttpResponse<String> badSort = get("/api/applications?sort=abc", token);
        assertThat(badSort.statusCode()).isEqualTo(400);
        assertThat(errorOf(badSort)).isEqualTo("Unknown sort property 'abc'");
    }

    @Test
    void stats_emptyAndFilled() throws Exception {
        HttpResponse<String> empty = get("/api/applications/stats", token);
        assertThat(empty.statusCode()).isEqualTo(200);
        assertThat(JsonPath.<Object>read(empty.body(), "$.total")).isEqualTo(0);
        assertThat((Map<String, Object>) JsonPath.read(empty.body(), "$.byStatus"))
                .containsOnlyKeys("APPLIED", "INTERVIEW", "OFFER", "REJECTED");
        assertThat(JsonPath.<Object>read(empty.body(), "$.interviewRate")).isEqualTo(0.0);

        createManual("A", "2026-11-01", "APPLIED");
        createManual("B", "2026-11-01", "INTERVIEW");
        createManual("C", "2026-11-01", "OFFER");

        HttpResponse<String> r = get("/api/applications/stats", token);
        assertThat(JsonPath.<Object>read(r.body(), "$.total")).isEqualTo(3);
        assertThat(JsonPath.<Object>read(r.body(), "$.interviewRate")).isEqualTo(0.667);
        assertThat(JsonPath.<Object>read(r.body(), "$.offerRate")).isEqualTo(0.333);
        assertThat(JsonPath.<Object>read(r.body(), "$.byStatus.REJECTED")).isEqualTo(0);
    }

    @Test
    void put_isFullReplacement_statusKeptWhenMissing_vacancyIdIgnored() throws Exception {
        long id = createManual("Kaspi", "2026-11-20", "INTERVIEW");
        // ещё раз с notes и interviewDate, чтобы было что стирать
        put("/api/applications/" + id, token, """
                {"companyName":"Kaspi","jobTitle":"J","appliedDate":"2026-11-20","notes":"n",
                 "interviewDate":"2026-12-10T15:00:00","jobUrl":"https://e.com"}""");

        HttpResponse<String> r = put("/api/applications/" + id, token, """
                {"companyName":"Kolesa","jobTitle":"J2","appliedDate":"2026-11-21","vacancyId":123}""");

        assertThat(r.statusCode()).isEqualTo(200);
        Map<String, Object> body = JsonPath.read(r.body(), "$");
        assertThat(body).containsEntry("companyName", "Kolesa")
                .containsEntry("status", "INTERVIEW")   // не прислали — остался
                .containsEntry("notes", null)           // не прислали — стёрлось
                .containsEntry("interviewDate", null)
                .containsEntry("jobUrl", null)
                .containsEntry("vacancyId", null);      // vacancyId в PUT игнорируется
    }

    @Test
    void put_missingRequiredFields_is400() throws Exception {
        long id = createManual("Kaspi", "2026-11-20", "APPLIED");
        HttpResponse<String> r = put("/api/applications/" + id, token, "{\"status\":\"OFFER\"}");
        assertThat(r.statusCode()).isEqualTo(400);
        assertThat((Map<String, Object>) JsonPath.read(r.body(), "$"))
                .containsOnlyKeys("companyName", "jobTitle", "appliedDate");
    }

    @Test
    void delete_then404_andDeleteAgain404() throws Exception {
        long id = createManual("Kaspi", "2026-11-20", "APPLIED");

        HttpResponse<String> del = send(authorized("/api/applications/" + id, token).DELETE());
        assertThat(del.statusCode()).isEqualTo(204);
        assertThat(del.body()).isEmpty();

        HttpResponse<String> again = send(authorized("/api/applications/" + id, token).DELETE());
        assertThat(again.statusCode()).isEqualTo(404);
        assertThat(errorOf(again)).isEqualTo("Application not found: " + id);
        assertThat(get("/api/applications/" + id, token).statusCode()).isEqualTo(404);
    }

    @Test
    void getById_nonNumericId_is400() throws Exception {
        HttpResponse<String> r = get("/api/applications/abc", token);
        assertThat(r.statusCode()).isEqualTo(400);
        assertThat(errorOf(r)).isEqualTo("Invalid value for parameter 'id'");
    }

    // =====================================================================
    // Трекер: чужие отклики
    // =====================================================================

    @Test
    void foreignApplication_looksExactlyLikeMissing() throws Exception {
        long id = createManual("Kaspi", "2026-11-20", "APPLIED");
        String stranger = register(uniqueEmail(), "Stranger", "password123");
        String body = "{\"companyName\":\"Hacked\",\"jobTitle\":\"J\",\"appliedDate\":\"2026-11-20\"}";

        HttpResponse<String> getR = get("/api/applications/" + id, stranger);
        HttpResponse<String> putR = put("/api/applications/" + id, stranger, body);
        HttpResponse<String> delR = send(authorized("/api/applications/" + id, stranger).DELETE());

        for (HttpResponse<String> r : List.of(getR, putR, delR)) {
            assertThat(r.statusCode()).isEqualTo(404);
            assertThat(errorOf(r)).isEqualTo("Application not found: " + id);
        }
        // у владельца ничего не изменилось
        HttpResponse<String> mine = get("/api/applications/" + id, token);
        assertThat(JsonPath.<String>read(mine.body(), "$.companyName")).isEqualTo("Kaspi");
        // чужой список и статистика пустые
        assertThat(JsonPath.<Object>read(get("/api/applications", stranger).body(), "$.page.totalElements")).isEqualTo(0);
        assertThat(JsonPath.<Object>read(get("/api/applications/stats", stranger).body(), "$.total")).isEqualTo(0);
    }

    // =====================================================================
    // Трекер: создание из вакансии (Q3)
    // =====================================================================

    @Test
    void fromVacancy_copiesDataAndUsesTodayInKazakhstan() throws Exception {
        Vacancy v = saveVacancy(x -> { });

        HttpResponse<String> r = post("/api/applications", token, "{\"vacancyId\":%d}".formatted(v.getId()));

        assertThat(r.statusCode()).isEqualTo(201);
        Map<String, Object> body = JsonPath.read(r.body(), "$");
        assertThat(body).containsEntry("companyName", v.getCompanyName())
                .containsEntry("jobTitle", v.getTitle())
                .containsEntry("jobUrl", v.getUrl())
                .containsEntry("status", "APPLIED")
                .containsEntry("appliedDate", LocalDate.now(ZoneId.of("Asia/Almaty")).toString())
                .containsEntry("vacancyId", v.getId().intValue());
    }

    @Test
    void fromVacancy_secondTime409_butOtherUserCanAdd() throws Exception {
        Vacancy v = saveVacancy(x -> { });
        String body = "{\"vacancyId\":%d}".formatted(v.getId());
        post("/api/applications", token, body);

        HttpResponse<String> again = post("/api/applications", token, body);
        assertThat(again.statusCode()).isEqualTo(409);
        assertThat(errorOf(again)).isEqualTo("Vacancy already in tracker");

        String other = register(uniqueEmail(), "Other", "password123");
        assertThat(post("/api/applications", other, body).statusCode()).isEqualTo(201);
    }

    @Test
    void fromVacancy_unknownVacancy_is404() throws Exception {
        HttpResponse<String> r = post("/api/applications", token, "{\"vacancyId\":99999999}");
        assertThat(r.statusCode()).isEqualTo(404);
        assertThat(errorOf(r)).isEqualTo("Vacancy not found");
    }

    /** У вакансии может не быть компании (в api.md companyName «может быть null»). */
    @Test
    void fromVacancy_withoutCompanyName_canStillBeAddedWithOneClick() throws Exception {
        Vacancy v = saveVacancy(x -> x.setCompanyName(null));

        HttpResponse<String> r = post("/api/applications", token, "{\"vacancyId\":%d}".formatted(v.getId()));
        assertThat(r.statusCode()).as("ответ: %s", r.body()).isEqualTo(201);
        assertThat(JsonPath.<Object>read(r.body(), "$.companyName")).isNull();
        long id = ((Number) JsonPath.read(r.body(), "$.id")).longValue();

        // Такой отклик можно редактировать и без компании (решение Лида в B8)
        HttpResponse<String> put = put("/api/applications/" + id, token,
                "{\"jobTitle\":\"J\",\"appliedDate\":\"2026-11-20\",\"status\":\"INTERVIEW\"}");
        assertThat(put.statusCode()).as("PUT: %s", put.body()).isEqualTo(200);
        assertThat(JsonPath.<Object>read(put.body(), "$.companyName")).isNull();
        assertThat(JsonPath.<String>read(put.body(), "$.status")).isEqualTo("INTERVIEW");
    }

    /** Пустая компания разрешена только у отклика из вакансии — у ручного по-прежнему 400. */
    @Test
    void manualApplication_stillRequiresCompany_inPut() throws Exception {
        long id = createManual("Kaspi", "2026-11-20", "APPLIED");
        HttpResponse<String> r = put("/api/applications/" + id, token,
                "{\"companyName\":\"  \",\"jobTitle\":\"J\",\"appliedDate\":\"2026-11-20\"}");
        assertThat(r.statusCode()).as("ответ: %s", r.body()).isEqualTo(400);
        assertThat((Map<String, Object>) JsonPath.read(r.body(), "$")).containsOnlyKeys("companyName");
    }

    /** Двойной клик по «Добавить в трекер»: один 201, остальные 409, без 500. */
    @Test
    void fromVacancy_doubleClick_neverReturns500() throws Exception {
        Vacancy v = saveVacancy(x -> { });
        String body = "{\"vacancyId\":%d}".formatted(v.getId());

        List<Integer> statuses = concurrently(10, () -> post("/api/applications", token, body).statusCode());

        assertThat(statuses).as("коды ответов: %s", statuses).containsOnly(201, 409);
        assertThat(statuses).filteredOn(s -> s == 201).hasSize(1);
    }

    // =====================================================================
    // Профиль /api/me
    // =====================================================================

    @Test
    void me_newUser_hasEmptyProfileInRussian() throws Exception {
        String email = uniqueEmail();
        String t = register(email, "Aru", "password123");

        HttpResponse<String> r = get("/api/me", t);
        assertThat(r.statusCode()).isEqualTo(200);
        Map<String, Object> body = JsonPath.read(r.body(), "$");
        assertThat(body).containsOnlyKeys("email", "username", "direction", "skills", "level",
                "city", "githubUrl", "linkedinUrl", "language");
        assertThat(body).containsEntry("email", email).containsEntry("language", "ru")
                .containsEntry("direction", null).containsEntry("skills", List.of());
    }

    @Test
    void me_put_fullReplacement_languageKept_emailIgnored() throws Exception {
        put("/api/me", token, """
                {"username":"Almas","direction":"BACKEND","skills":[" Java ","java","Spring"],"level":"STUDENT",
                 "city":"Алматы","githubUrl":"https://github.com/almas",
                 "linkedinUrl":"https://kz.linkedin.com/in/almas","language":"kk"}""");

        HttpResponse<String> r = put("/api/me", token,
                "{\"username\":\"Almas2\",\"email\":\"hacker@test.com\",\"city\":\"\"}");

        assertThat(r.statusCode()).isEqualTo(200);
        Map<String, Object> body = JsonPath.read(r.body(), "$");
        assertThat(body).containsEntry("username", "Almas2")
                .containsEntry("language", "kk")      // не прислали — остался
                .containsEntry("direction", null)     // не прислали — стёрлось
                .containsEntry("city", null)          // пустая строка = null
                .containsEntry("githubUrl", null)
                .containsEntry("skills", List.of());
        assertThat((String) body.get("email")).isNotEqualTo("hacker@test.com");
    }

    @Test
    void me_put_skillsAreTrimmedAndDeduplicated() throws Exception {
        HttpResponse<String> r = put("/api/me", token,
                "{\"username\":\"A\",\"skills\":[\" Java \",\"java\",\"Spring\",\"JAVA\"]}");
        assertThat(JsonPath.<List<String>>read(r.body(), "$.skills")).containsExactly("Java", "Spring");
    }

    @Test
    void me_put_dangerousOrFakeLinks_areRejected() throws Exception {
        for (String url : List.of("javascript:alert(1)", "http://github.com/a", "https://github.com.evil.com/a",
                "https://evil.com/github.com/a", "https://github.com/")) {
            HttpResponse<String> r = put("/api/me", token,
                    "{\"username\":\"A\",\"githubUrl\":\"%s\"}".formatted(url));
            assertThat(r.statusCode()).as(url).isEqualTo(400);
            assertThat((Map<String, Object>) JsonPath.read(r.body(), "$")).as(url).containsOnlyKeys("githubUrl");
        }
        for (String url : List.of("javascript:alert(1)", "https://linkedin.com.evil.com/in/a")) {
            HttpResponse<String> r = put("/api/me", token,
                    "{\"username\":\"A\",\"linkedinUrl\":\"%s\"}".formatted(url));
            assertThat(r.statusCode()).as(url).isEqualTo(400);
        }
    }

    @Test
    void me_put_fieldErrors() throws Exception {
        List<String> skills31 = new ArrayList<>();
        for (int i = 0; i < 31; i++) {
            skills31.add("\"s" + i + "\"");
        }
        assertFieldError("{\"username\":\"   \"}", "username");
        assertFieldError("{\"username\":\"%s\"}".formatted("A".repeat(101)), "username");
        assertFieldError("{\"username\":\"A\",\"language\":\"RU\"}", "language");
        assertFieldError("{\"username\":\"A\",\"city\":\"%s\"}".formatted("c".repeat(101)), "city");
        assertFieldError("{\"username\":\"A\",\"skills\":[%s]}".formatted(String.join(",", skills31)), "skills");
        assertFieldError("{\"username\":\"A\",\"skills\":[\"ok\",\"\"]}", "skills[1]");
        assertFieldError("{\"username\":\"A\",\"skills\":[\"%s\"]}".formatted("s".repeat(51)), "skills[0]");
    }

    @Test
    void me_put_unknownEnum_isInvalidRequestBody() throws Exception {
        for (String body : List.of("{\"username\":\"A\",\"direction\":\"CEO\"}",
                "{\"username\":\"A\",\"level\":\"GURU\"}")) {
            HttpResponse<String> r = put("/api/me", token, body);
            assertThat(r.statusCode()).as(body).isEqualTo(400);
            assertThat(errorOf(r)).as(body).isEqualTo("Invalid request body");
        }
    }

    // =====================================================================
    // 404 / 405 / прочее
    // =====================================================================

    @Test
    void wrongMethod_is405WithAllowHeader() throws Exception {
        for (String path : List.of("/api/me", "/api/applications/stats", "/api/vacancies/1")) {
            HttpResponse<String> r = send(authorized(path, token).method("PATCH", HttpRequest.BodyPublishers.noBody()));
            assertThat(r.statusCode()).as(path).isEqualTo(405);
            assertThat(errorOf(r)).as(path).isEqualTo("Method Not Allowed");
            assertThat(r.headers().firstValue("Allow")).as(path).isPresent();
        }
        // публичная зона: GET на адрес, где есть только POST
        HttpResponse<String> r = get("/api/auth/login", null);
        assertThat(r.statusCode()).isEqualTo(405);
        assertThat(errorOf(r)).isEqualTo("Method Not Allowed");
    }

    @Test
    void unknownPath_withToken_is404Json() throws Exception {
        HttpResponse<String> r = get("/api/applications/1/nothing", token);
        assertThat(r.statusCode()).isEqualTo(404);
        assertThat(errorOf(r)).isEqualTo("Not Found");
    }

    /** Договор: «Тело ошибки всегда JSON с полем error». */
    @Test
    void wrongContentType_returnsJsonError() throws Exception {
        HttpResponse<String> r = send(HttpRequest.newBuilder(uri("/api/auth/login"))
                .header("Content-Type", "text/plain")
                .POST(HttpRequest.BodyPublishers.ofString("email=a&password=b")));
        assertThat(r.statusCode()).isBetween(400, 499);
        assertThat(r.body()).as("код %d", r.statusCode()).contains("\"error\"");
    }

    // =====================================================================
    // Помощники
    // =====================================================================

    private void assertFieldError(String body, String key) throws Exception {
        HttpResponse<String> r = put("/api/me", token, body);
        assertThat(r.statusCode()).as(body).isEqualTo(400);
        assertThat((Map<String, Object>) JsonPath.read(r.body(), "$")).as(body).containsOnlyKeys(key);
    }

    private long createManual(String company, String date, String status) throws Exception {
        HttpResponse<String> r = post("/api/applications", token,
                "{\"companyName\":\"%s\",\"jobTitle\":\"Dev\",\"appliedDate\":\"%s\",\"status\":\"%s\"}"
                        .formatted(company, date, status));
        assertThat(r.statusCode()).isEqualTo(201);
        return ((Number) JsonPath.read(r.body(), "$.id")).longValue();
    }

    private Vacancy saveVacancy(Consumer<Vacancy> customize) {
        String ext = "qa-" + System.nanoTime();
        Vacancy v = new Vacancy();
        v.setSource(VacancySource.HH);
        v.setExternalId(ext);
        v.setTitle("Java Developer " + ext);
        v.setCompanyName("Kaspi");
        v.setUrl("https://hh.kz/vacancy/" + ext);
        v.setPublishedAt(Instant.now());
        v.setLastSeenAt(Instant.now());
        customize.accept(v);
        return vacancyRepository.save(v);
    }

    private int registerStatus(String password) throws Exception {
        return registerRaw(uniqueEmail(), "A", password).statusCode();
    }

    private String register(String email, String username, String password) throws Exception {
        HttpResponse<String> r = registerRaw(email, username, password);
        assertThat(r.statusCode()).as("регистрация: %s", r.body()).isEqualTo(201);
        return JsonPath.read(r.body(), "$.token");
    }

    private HttpResponse<String> registerRaw(String email, String username, String password) throws Exception {
        return post("/api/auth/register", null,
                "{\"email\":\"%s\",\"username\":\"%s\",\"password\":\"%s\"}".formatted(email, username, password));
    }

    private static String uniqueEmail() {
        return "qa" + System.nanoTime() + "@test.com";
    }

    private <T> List<T> concurrently(int count, Callable<T> task) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(count);
        try {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<T>> futures = new ArrayList<>();
            for (int i = 0; i < count; i++) {
                futures.add(pool.submit(() -> {
                    start.await();
                    return task.call();
                }));
            }
            start.countDown();
            List<T> results = new ArrayList<>();
            for (Future<T> f : futures) {
                results.add(f.get());
            }
            return results;
        } finally {
            pool.shutdownNow();
        }
    }

    private String errorOf(HttpResponse<String> r) {
        return JsonPath.read(r.body(), "$.error");
    }

    private HttpResponse<String> get(String path, String bearer) throws Exception {
        return send(authorized(path, bearer).GET());
    }

    private HttpResponse<String> post(String path, String bearer, String json) throws Exception {
        return send(authorized(path, bearer).header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json)));
    }

    private HttpResponse<String> put(String path, String bearer, String json) throws Exception {
        return send(authorized(path, bearer).header("Content-Type", "application/json")
                .PUT(HttpRequest.BodyPublishers.ofString(json)));
    }

    private HttpRequest.Builder authorized(String path, String bearer) {
        HttpRequest.Builder b = HttpRequest.newBuilder(uri(path));
        if (bearer != null) {
            b.header("Authorization", "Bearer " + bearer);
        }
        return b;
    }

    private HttpResponse<String> send(HttpRequest.Builder request) throws Exception {
        return http.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private URI uri(String path) {
        return URI.create("http://localhost:" + port + path);
    }
}
