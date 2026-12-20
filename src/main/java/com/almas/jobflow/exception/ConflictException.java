package com.almas.jobflow.exception;

/** Действие противоречит уже существующим данным (например, вакансия уже в трекере) → 409. */
public class ConflictException extends RuntimeException {

    public ConflictException(String message) {
        super(message);
    }
}
