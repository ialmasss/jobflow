package com.almas.jobflow.dto;

import com.almas.jobflow.model.ApplicationStatus;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Тело создания и изменения отклика.
 *
 * companyName, jobTitle и appliedDate обязательны, но проверяет их сервис, а не аннотации:
 * при создании из вакансии (vacancyId) их можно не присылать — сервер возьмёт их из вакансии.
 * У отклика из вакансии companyName может остаться пустым: не у всех вакансий указана компания.
 * vacancyId учитывается только при создании; в PUT он игнорируется.
 */
public record JobApplicationRequest(
        @Size(max = 255) String companyName,
        @Size(max = 500) String jobTitle,
        /**
         * Только ссылки http:// и https:// (или пусто). Ссылку вида "javascript:..." фронтенд
         * мог бы показать как кликабельную, и нажатие выполнило бы чужой код (BUG-007).
         */
        @Size(max = 1000)
        @Pattern(regexp = "^$|^https?://\\S+$", flags = Pattern.Flag.CASE_INSENSITIVE,
                message = "must be a http:// or https:// link")
        String jobUrl,
        ApplicationStatus status,
        LocalDate appliedDate,
        LocalDateTime interviewDate,
        @Size(max = 2000) String notes,
        Long vacancyId
) {
}
