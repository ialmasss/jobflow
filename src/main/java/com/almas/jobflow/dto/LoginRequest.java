package com.almas.jobflow.dto;

import jakarta.validation.constraints.NotBlank;

public record LoginRequest(
        @NotBlank String email,
        @NotBlank String password
) {

    /** Email приводим к тому же виду, в котором он сохранён при регистрации. */
    public LoginRequest {
        email = RegisterRequest.normalizeEmail(email);
    }
}
