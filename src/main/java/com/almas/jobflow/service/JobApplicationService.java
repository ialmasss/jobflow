package com.almas.jobflow.service;

import com.almas.jobflow.dto.JobApplicationRequest;
import com.almas.jobflow.dto.JobApplicationResponse;
import com.almas.jobflow.exception.ConflictException;
import com.almas.jobflow.exception.DatabaseErrors;
import com.almas.jobflow.exception.FieldValidationException;
import com.almas.jobflow.exception.ResourceNotFoundException;
import com.almas.jobflow.model.ApplicationStatus;
import com.almas.jobflow.model.JobApplication;
import com.almas.jobflow.model.User;
import com.almas.jobflow.model.Vacancy;
import com.almas.jobflow.repository.JobApplicationRepository;
import com.almas.jobflow.repository.UserRepository;
import com.almas.jobflow.repository.VacancyRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import com.almas.jobflow.dto.StatsResponse;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.EnumMap;
import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class JobApplicationService {

    /** «Сегодня» для даты отклика по умолчанию считаем по времени Казахстана. */
    static final ZoneId KAZAKHSTAN = ZoneId.of("Asia/Almaty");

    private final JobApplicationRepository repository;
    private final UserRepository userRepository;
    private final VacancyRepository vacancyRepository;
    private final Clock clock;

    public JobApplicationService(JobApplicationRepository repository, UserRepository userRepository,
                                 VacancyRepository vacancyRepository, Clock clock) {
        this.repository = repository;
        this.userRepository = userRepository;
        this.vacancyRepository = vacancyRepository;
        this.clock = clock;
    }

    public JobApplicationResponse create(String ownerEmail, JobApplicationRequest request) {
        User owner = userRepository.findByEmail(ownerEmail)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (request.vacancyId() != null) {
            request = fillFromVacancy(ownerEmail, request);
        }
        // У отклика из вакансии компании может не быть: не у всех вакансий она указана (BUG-008).
        validateRequired(request, request.vacancyId() != null);

        JobApplication application = new JobApplication();
        application.setOwner(owner);
        application.setStatus(ApplicationStatus.APPLIED);
        application.setVacancyId(request.vacancyId());
        applyRequest(application, request);
        try {
            return JobApplicationResponse.from(repository.save(application));
        } catch (DataIntegrityViolationException ex) {
            // Двойной клик «Добавить в трекер»: оба запроса прошли проверку в fillFromVacancy,
            // но второй база не пустила (одна вакансия — один отклик). Отвечаем 409, а не 500 (BUG-002).
            if (DatabaseErrors.isViolationOf(ex, "uk_job_application_user_vacancy")) {
                throw new ConflictException("Vacancy already in tracker");
            }
            throw ex;
        }
    }

    /**
     * «Добавить в трекер» с карточки вакансии: поля, которых нет в запросе,
     * берём из вакансии, а дату отклика ставим сегодняшнюю.
     */
    private JobApplicationRequest fillFromVacancy(String ownerEmail, JobApplicationRequest request) {
        Vacancy vacancy = vacancyRepository.findById(request.vacancyId())
                .orElseThrow(() -> new ResourceNotFoundException("Vacancy not found"));
        if (repository.existsByOwnerEmailAndVacancyId(ownerEmail, vacancy.getId())) {
            throw new ConflictException("Vacancy already in tracker");
        }
        return new JobApplicationRequest(
                isBlank(request.companyName()) ? vacancy.getCompanyName() : request.companyName(),
                isBlank(request.jobTitle()) ? vacancy.getTitle() : request.jobTitle(),
                isBlank(request.jobUrl()) ? vacancy.getUrl() : request.jobUrl(),
                request.status(),
                request.appliedDate() == null ? LocalDate.now(clock.withZone(KAZAKHSTAN)) : request.appliedDate(),
                request.interviewDate(),
                request.notes(),
                vacancy.getId());
    }

    /** Обязательные поля. Ответ — 400 в формате «поле → сообщение», как у обычной валидации. */
    private static void validateRequired(JobApplicationRequest request, boolean companyOptional) {
        Map<String, String> errors = new LinkedHashMap<>();
        if (!companyOptional && isBlank(request.companyName())) {
            errors.put("companyName", "must not be blank");
        }
        if (isBlank(request.jobTitle())) {
            errors.put("jobTitle", "must not be blank");
        }
        if (request.appliedDate() == null) {
            errors.put("appliedDate", "must not be null");
        }
        if (!errors.isEmpty()) {
            throw new FieldValidationException(errors);
        }
    }

    private static String blankToNull(String value) {
        return isBlank(value) ? null : value.trim();
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    public Page<JobApplicationResponse> getAll(String ownerEmail, ApplicationStatus status, Pageable pageable) {
        Page<JobApplication> page = (status == null)
                ? repository.findByOwnerEmail(ownerEmail, pageable)
                : repository.findByOwnerEmailAndStatus(ownerEmail, status, pageable);
        return page.map(JobApplicationResponse::from);
    }

    public JobApplicationResponse getById(String ownerEmail, Long id) {
        return JobApplicationResponse.from(findOrThrow(ownerEmail, id));
    }

    public JobApplicationResponse update(String ownerEmail, Long id, JobApplicationRequest request) {
        JobApplication application = findOrThrow(ownerEmail, id);
        // Компания необязательна у отклика из вакансии. Если вакансию уже удалили (vacancyId стал null),
        // узнаём такой отклик по тому, что компании у него и так нет — иначе его нельзя было бы изменить.
        boolean companyOptional = application.getVacancyId() != null || isBlank(application.getCompanyName());
        validateRequired(request, companyOptional);
        applyRequest(application, request);
        return JobApplicationResponse.from(repository.save(application));
    }

    public void delete(String ownerEmail, Long id) {
        repository.delete(findOrThrow(ownerEmail, id));
    }

    private JobApplication findOrThrow(String ownerEmail, Long id) {
        return repository.findByIdAndOwnerEmail(id, ownerEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Application not found: " + id));
    }

    private void applyRequest(JobApplication application, JobApplicationRequest request) {
        // Пустую строку храним как null: «компании нет» должно выглядеть одинаково.
        application.setCompanyName(blankToNull(request.companyName()));
        application.setJobTitle(request.jobTitle().trim());
        application.setJobUrl(blankToNull(request.jobUrl()));
        if (request.status() != null) {
            application.setStatus(request.status());
        }
        application.setAppliedDate(request.appliedDate());
        application.setInterviewDate(request.interviewDate());
        application.setNotes(request.notes());
    }

    public StatsResponse getStats(String ownerEmail) {
        Map<ApplicationStatus, Long> byStatus = new EnumMap<>(ApplicationStatus.class);
        for (ApplicationStatus status : ApplicationStatus.values()) {
            byStatus.put(status, 0L);
        }
        for (JobApplicationRepository.StatusCount row : repository.countByStatusForOwner(ownerEmail)) {
            byStatus.put(row.getStatus(), row.getTotal());
        }

        long total = byStatus.values().stream().mapToLong(Long::longValue).sum();
        long offers = byStatus.get(ApplicationStatus.OFFER);
        long interviews = byStatus.get(ApplicationStatus.INTERVIEW) + offers;

        return new StatsResponse(total, byStatus, rate(interviews, total), rate(offers, total));
    }

    private double rate(long part, long total) {
        if (total == 0) {
            return 0.0;
        }
        return Math.round(part * 1000.0 / total) / 1000.0;
    }
}