package com.almas.jobflow.dto;

import com.almas.jobflow.validation.MaxUtf8Bytes;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.Locale;

public record RegisterRequest(
        @NotBlank @Email @Size(max = 255) String email,
        @NotBlank @Size(max = 100) String username,
        /** 8–72 символа и не больше 72 байт: ограничение BCrypt (см. MaxUtf8Bytes). */
        @NotBlank @Size(min = 8, max = 72) @MaxUtf8Bytes(72) String password
) {

    /**
     * Компактный конструктор record: выполняется при создании объекта из JSON,
     * то есть до проверки @Valid. Email храним без пробелов и в нижнем регистре:
     * "Almas@Mail.com " и "almas@mail.com" — один и тот же ящик.
     */
    public RegisterRequest {
        email = normalizeEmail(email);
        username = username == null ? null : username.trim();
    }

    public static String normalizeEmail(String email) {
        return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
    }
}
