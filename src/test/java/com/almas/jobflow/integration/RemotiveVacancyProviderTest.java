package com.almas.jobflow.integration;

import com.almas.jobflow.config.VacancyProperties;
import com.almas.jobflow.integration.remotive.RemotiveVacancyProvider;
import com.almas.jobflow.model.VacancySource;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/** Проверяем, что JSON от Remotive правильно превращается в ImportedVacancy (без настоящего интернета). */
class RemotiveVacancyProviderTest {

    private static final String URL = "https://remotive.test/api/remote-jobs";

    @Test
    void mapsRemotiveJobToImportedVacancy() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo(URL)).andRespond(withSuccess("""
                {
                  "0-legal-notice": "ignored",
                  "jobs": [{
                    "id": 2069746,
                    "url": "https://remotive.com/remote-jobs/software-development/java-dev-2069746",
                    "title": "Senior Java Developer",
                    "company_name": "Acme",
                    "company_logo": "https://remotive.com/job/2069746/logo",
                    "category": "Software Development",
                    "tags": ["Java", "Spring", "Docker"],
                    "job_type": "full_time",
                    "publication_date": "2026-12-14T20:34:41",
                    "candidate_required_location": "Worldwide",
                    "salary": "$80k - $100k",
                    "description": "<p>We use <b>Java</b> &amp; Spring.</p><ul><li>Build APIs</li></ul>"
                  }]
                }
                """, MediaType.APPLICATION_JSON));

        RemotiveVacancyProvider provider = new RemotiveVacancyProvider(builder, properties());
        List<ImportedVacancy> result = provider.fetch();

        server.verify();
        assertThat(result).hasSize(1);
        ImportedVacancy vacancy = result.getFirst();
        assertThat(vacancy.source()).isEqualTo(VacancySource.REMOTIVE);
        assertThat(vacancy.externalId()).isEqualTo("2069746");
        assertThat(vacancy.title()).isEqualTo("Senior Java Developer");
        assertThat(vacancy.companyName()).isEqualTo("Acme");
        assertThat(vacancy.remote()).isTrue();
        assertThat(vacancy.locationNote()).isEqualTo("Worldwide");
        assertThat(vacancy.salaryText()).isEqualTo("$80k - $100k");
        assertThat(vacancy.employmentType()).isEqualTo("Full time");
        assertThat(vacancy.skills()).isEqualTo("java, spring, docker");
        assertThat(vacancy.description()).isEqualTo("We use Java & Spring.\n• Build APIs");
        assertThat(vacancy.publishedAt()).isEqualTo(Instant.parse("2026-12-14T20:34:41Z"));
    }

    private static VacancyProperties properties() {
        return new VacancyProperties(true, true, 14,
                new VacancyProperties.Remotive(true, URL),
                new VacancyProperties.Hh("", "Jobflow/1.0", "40", List.of("96"), 5));
    }
}
