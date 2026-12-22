package com.almas.jobflow.service;

import com.almas.jobflow.dto.JobApplicationRequest;
import com.almas.jobflow.dto.JobApplicationResponse;
import com.almas.jobflow.dto.StatsResponse;
import com.almas.jobflow.exception.ConflictException;
import com.almas.jobflow.exception.FieldValidationException;
import com.almas.jobflow.exception.ResourceNotFoundException;
import com.almas.jobflow.model.ApplicationStatus;
import com.almas.jobflow.model.JobApplication;
import com.almas.jobflow.model.User;
import com.almas.jobflow.model.Vacancy;
import com.almas.jobflow.repository.JobApplicationRepository;
import com.almas.jobflow.repository.UserRepository;
import com.almas.jobflow.repository.VacancyRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class JobApplicationServiceTest {

    @Mock
    private JobApplicationRepository repository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private VacancyRepository vacancyRepository;

    private JobApplicationService service;

    /** 2026-12-19 22:00 UTC — в Казахстане (UTC+5) уже 20 декабря. */
    private final Clock clock = Clock.fixed(Instant.parse("2026-12-19T22:00:00Z"), ZoneOffset.UTC);

    @BeforeEach
    void setUp() {
        service = new JobApplicationService(repository, userRepository, vacancyRepository, clock);
    }

    @Test
    void getByIdReturnsApplicationOfItsOwner() {
        when(repository.findByIdAndOwnerEmail(1L, "alice@test.com"))
                .thenReturn(Optional.of(sampleApplication(1L)));

        JobApplicationResponse response = service.getById("alice@test.com", 1L);

        assertThat(response.id()).isEqualTo(1L);
        assertThat(response.companyName()).isEqualTo("Kaspi");
    }

    @Test
    void getByIdThrowsNotFoundForAnotherUsersApplication() {
        when(repository.findByIdAndOwnerEmail(1L, "bob@test.com"))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getById("bob@test.com", 1L))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void createSetsOwnerAndDefaultStatus() {
        User alice = new User();
        alice.setEmail("alice@test.com");
        when(userRepository.findByEmail("alice@test.com")).thenReturn(Optional.of(alice));
        when(repository.save(any(JobApplication.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        JobApplicationRequest request = new JobApplicationRequest(
                "Kaspi", "Java Intern", null, null, LocalDate.of(2026, 11, 20), null, null, null);

        JobApplicationResponse response = service.create("alice@test.com", request);

        assertThat(response.status()).isEqualTo(ApplicationStatus.APPLIED);

        ArgumentCaptor<JobApplication> captor = ArgumentCaptor.forClass(JobApplication.class);
        verify(repository).save(captor.capture());
        assertThat(captor.getValue().getOwner()).isSameAs(alice);
    }

    @Test
    void updateKeepsCurrentStatusWhenRequestHasNoStatus() {
        JobApplication existing = sampleApplication(1L);
        existing.setStatus(ApplicationStatus.INTERVIEW);
        when(repository.findByIdAndOwnerEmail(1L, "alice@test.com")).thenReturn(Optional.of(existing));
        when(repository.save(any(JobApplication.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        JobApplicationRequest request = new JobApplicationRequest(
                "Kaspi", "Java Junior", null, null, LocalDate.of(2026, 11, 20), null, null, null);

        JobApplicationResponse response = service.update("alice@test.com", 1L, request);

        assertThat(response.status()).isEqualTo(ApplicationStatus.INTERVIEW);
        assertThat(response.jobTitle()).isEqualTo("Java Junior");
    }

    @Test
    void createFromVacancyFillsMissingFieldsAndUsesKazakhstanToday() {
        User alice = new User();
        alice.setEmail("alice@test.com");
        when(userRepository.findByEmail("alice@test.com")).thenReturn(Optional.of(alice));
        when(vacancyRepository.findById(5L)).thenReturn(Optional.of(sampleVacancy(5L)));
        when(repository.save(any(JobApplication.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        JobApplicationRequest request = new JobApplicationRequest(
                null, null, null, null, null, null, null, 5L);

        JobApplicationResponse response = service.create("alice@test.com", request);

        assertThat(response.vacancyId()).isEqualTo(5L);
        assertThat(response.companyName()).isEqualTo("Kaspi");
        assertThat(response.jobTitle()).isEqualTo("Java Developer");
        assertThat(response.jobUrl()).isEqualTo("https://hh.kz/vacancy/5");
        assertThat(response.appliedDate()).isEqualTo(LocalDate.of(2026, 12, 20));
    }

    @Test
    void createFromVacancyAlreadyInTrackerIsConflict() {
        when(userRepository.findByEmail("alice@test.com")).thenReturn(Optional.of(new User()));
        when(vacancyRepository.findById(5L)).thenReturn(Optional.of(sampleVacancy(5L)));
        when(repository.existsByOwnerEmailAndVacancyId("alice@test.com", 5L)).thenReturn(true);

        JobApplicationRequest request = new JobApplicationRequest(
                null, null, null, null, null, null, null, 5L);

        assertThatThrownBy(() -> service.create("alice@test.com", request))
                .isInstanceOf(ConflictException.class);
        verify(repository, never()).save(any(JobApplication.class));
    }

    @Test
    void createWithoutVacancyRequiresCompanyTitleAndDate() {
        when(userRepository.findByEmail("alice@test.com")).thenReturn(Optional.of(new User()));

        JobApplicationRequest request = new JobApplicationRequest(
                " ", null, null, null, null, null, null, null);

        assertThatThrownBy(() -> service.create("alice@test.com", request))
                .isInstanceOfSatisfying(FieldValidationException.class, ex ->
                        assertThat(ex.getErrors()).containsOnlyKeys("companyName", "jobTitle", "appliedDate"));
    }

    @Test
    void deleteDoesNotTouchAnotherUsersApplication() {
        when(repository.findByIdAndOwnerEmail(1L, "bob@test.com"))
                .thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.delete("bob@test.com", 1L))
                .isInstanceOf(ResourceNotFoundException.class);

        verify(repository, never()).delete(any(JobApplication.class));
    }

    @Test
    void getStatsCountsByStatusAndCalculatesRates() {
        when(repository.countByStatusForOwner("alice@test.com")).thenReturn(List.of(
                statusCount(ApplicationStatus.APPLIED, 6L),
                statusCount(ApplicationStatus.INTERVIEW, 2L),
                statusCount(ApplicationStatus.REJECTED, 1L),
                statusCount(ApplicationStatus.OFFER, 1L)));

        StatsResponse stats = service.getStats("alice@test.com");

        assertThat(stats.total()).isEqualTo(10L);
        assertThat(stats.interviewRate()).isEqualTo(0.3);
        assertThat(stats.offerRate()).isEqualTo(0.1);
    }

    @Test
    void getStatsForUserWithoutApplicationsReturnsZeros() {
        when(repository.countByStatusForOwner("new@test.com")).thenReturn(List.of());

        StatsResponse stats = service.getStats("new@test.com");

        assertThat(stats.total()).isZero();
        assertThat(stats.byStatus().values()).containsOnly(0L);
        assertThat(stats.interviewRate()).isZero();
    }

    private JobApplication sampleApplication(Long id) {
        JobApplication application = new JobApplication();
        application.setId(id);
        application.setCompanyName("Kaspi");
        application.setJobTitle("Java Intern");
        application.setStatus(ApplicationStatus.APPLIED);
        application.setAppliedDate(LocalDate.of(2026, 11, 20));
        return application;
    }

    private Vacancy sampleVacancy(Long id) {
        Vacancy vacancy = new Vacancy();
        vacancy.setId(id);
        vacancy.setTitle("Java Developer");
        vacancy.setCompanyName("Kaspi");
        vacancy.setUrl("https://hh.kz/vacancy/" + id);
        return vacancy;
    }

    private JobApplicationRepository.StatusCount statusCount(ApplicationStatus status, Long total) {
        return new JobApplicationRepository.StatusCount() {
            @Override
            public ApplicationStatus getStatus() {
                return status;
            }

            @Override
            public Long getTotal() {
                return total;
            }
        };
    }
}