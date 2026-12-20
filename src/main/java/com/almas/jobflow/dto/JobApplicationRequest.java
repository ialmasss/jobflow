package com.almas.jobflow.dto;

import com.almas.jobflow.model.ApplicationStatus;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Тело создания и изменения отклика.
 *
 * companyName, jobTitle и appliedDate обязательны, но проверяет их сервис, а не аннотации:
 * при создании из вакансии (vacancyId) их можно не присылать — сервер возьмёт их из вакансии.
 * vacancyId учитывается только при создании; в PUT он игнорируется.
 */
public record JobApplicationRequest(
        @Size(max = 255) String companyName,
        @Size(max = 500) String jobTitle,
        @Size(max = 1000) String jobUrl,
        ApplicationStatus status,
        LocalDate appliedDate,
        LocalDateTime interviewDate,
        @Size(max = 2000) String notes,
        Long vacancyId
) {
}
