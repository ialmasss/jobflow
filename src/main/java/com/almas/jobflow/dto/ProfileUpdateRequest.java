package com.almas.jobflow.dto;

import com.almas.jobflow.model.CareerLevel;
import com.almas.jobflow.model.Direction;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 * Тело PUT /api/me. Это полная замена профиля: чего нет в запросе — станет пустым.
 * Исключение — language: если не прислать, останется прежним.
 *
 * Ссылки разрешены только на github.com и linkedin.com и только через https.
 * Это защита: иначе в профиль можно было бы сохранить ссылку вида "javascript:...",
 * которая выполнит чужой код у того, кто на неё нажмёт. Пустая строка = ссылки нет.
 */
public record ProfileUpdateRequest(
        @NotBlank @Size(max = 100) String username,
        Direction direction,
        @Size(max = 30) List<@NotBlank @Size(max = 50) String> skills,
        CareerLevel level,
        @Size(max = 100) String city,
        @Size(max = 255)
        @Pattern(regexp = "^$|^https://(www\\.)?github\\.com/.+",
                message = "must be a https://github.com/... link")
        String githubUrl,
        @Size(max = 255)
        @Pattern(regexp = "^$|^https://([a-z]{2,3}\\.|www\\.)?linkedin\\.com/.+",
                message = "must be a https://linkedin.com/... link")
        String linkedinUrl,
        @Pattern(regexp = "kk|ru|en", message = "must be one of: kk, ru, en")
        String language
) {
}
