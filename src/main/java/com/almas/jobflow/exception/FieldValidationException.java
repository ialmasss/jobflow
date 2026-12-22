package com.almas.jobflow.exception;

import java.util.Map;

/**
 * Ошибки полей, которые проверяет сервис, а не аннотации (@NotBlank и т.п.).
 * Отвечает 400 в том же формате «поле → сообщение», что и обычная валидация.
 */
public class FieldValidationException extends RuntimeException {

    private final Map<String, String> errors;

    public FieldValidationException(Map<String, String> errors) {
        super("Validation failed: " + errors);
        this.errors = Map.copyOf(errors);
    }

    public Map<String, String> getErrors() {
        return errors;
    }
}
