package com.almas.jobflow.integration;

import com.almas.jobflow.config.VacancyProperties;
import com.almas.jobflow.integration.hh.HhVacancyProvider;
import com.almas.jobflow.model.ExperienceLevel;
import com.almas.jobflow.model.VacancySource;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.queryParam;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

class HhVacancyProviderTest {

    @Test
    void isDisabledWithoutToken() {
        HhVacancyProvider provider = new HhVacancyProvider(RestClient.builder(), properties("", 5));
        assertThat(provider.isEnabled()).isFalse();
    }

    @Test
    void loadsAllPagesAndMapsFields() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();

        server.expect(requestTo(containsString("page=0")))
                .andExpect(queryParam("area", "40"))
                .andExpect(queryParam("professional_role", "96", "160"))
                .andExpect(header("Authorization", "Bearer secret-token"))
                .andExpect(header("HH-User-Agent", "Jobflow/1.0"))
                .andRespond(withSuccess(page("1001", "Java Developer"), MediaType.APPLICATION_JSON));
        server.expect(requestTo(containsString("page=1")))
                .andRespond(withSuccess(page("1002", "DevOps Engineer"), MediaType.APPLICATION_JSON));

        HhVacancyProvider provider = new HhVacancyProvider(builder, properties("secret-token", 5));
        List<ImportedVacancy> result = provider.fetch();

        server.verify();
        assertThat(result).extracting(ImportedVacancy::externalId).containsExactly("1001", "1002");

        ImportedVacancy first = result.getFirst();
        assertThat(first.source()).isEqualTo(VacancySource.HH);
        assertThat(first.title()).isEqualTo("Java Developer");
        assertThat(first.companyName()).isEqualTo("Kaspi.kz");
        assertThat(first.companyLogo()).isEqualTo("https://hh.test/logo90.png");
        assertThat(first.city()).isEqualTo("Алматы");
        assertThat(first.remote()).isTrue();
        assertThat(first.salaryFrom()).isEqualTo(500000);
        assertThat(first.salaryTo()).isNull();
        assertThat(first.salaryCurrency()).isEqualTo("KZT");
        assertThat(first.experience()).isEqualTo(ExperienceLevel.BETWEEN_1_AND_3);
        assertThat(first.employmentType()).isEqualTo("Полная занятость");
        assertThat(first.description()).isEqualTo("Опыт с Java\n\nПисать API");
        assertThat(first.url()).isEqualTo("https://hh.kz/vacancy/1001");
        assertThat(first.publishedAt()).isEqualTo(Instant.parse("2026-12-17T05:00:00Z"));
    }

    /** Одна страница ответа hh; всего страниц 2. */
    private static String page(String id, String name) {
        return """
                {
                  "pages": 2,
                  "items": [{
                    "id": "%s",
                    "name": "%s",
                    "area": {"id": "160", "name": "Алматы"},
                    "salary": {"from": 500000, "to": null, "currency": "KZT", "gross": false},
                    "employer": {"name": "Kaspi.kz", "logo_urls": {"90": "https://hh.test/logo90.png"}},
                    "snippet": {"requirement": "Опыт с <highlighttext>Java</highlighttext>", "responsibility": "Писать API"},
                    "experience": {"id": "between1And3", "name": "От 1 года до 3 лет"},
                    "employment": {"id": "full", "name": "Полная занятость"},
                    "schedule": {"id": "fullDay", "name": "Полный день"},
                    "work_format": [{"id": "REMOTE", "name": "Удалённо"}],
                    "alternate_url": "https://hh.kz/vacancy/%s",
                    "published_at": "2026-12-17T10:00:00+0500"
                  }]
                }
                """.formatted(id, name, id);
    }

    private static VacancyProperties properties(String token, int maxPages) {
        return new VacancyProperties(true, true, 14,
                new VacancyProperties.Remotive(false, "https://remotive.test"),
                new VacancyProperties.Hh(token, "Jobflow/1.0", "40", List.of("96", "160"), maxPages));
    }
}
