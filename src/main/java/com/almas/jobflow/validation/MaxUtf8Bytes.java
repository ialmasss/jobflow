package com.almas.jobflow.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Строка занимает не больше N байт в UTF-8.
 * Зачем: @Size считает символы, а BCrypt (шифрование пароля) принимает максимум 72 байта.
 * Латинская буква — 1 байт, русская и казахская — 2, эмодзи — 4.
 */
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
@Constraint(validatedBy = MaxUtf8BytesValidator.class)
public @interface MaxUtf8Bytes {

    int value();

    String message() default "must be at most {value} bytes (Cyrillic letters count as 2)";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
