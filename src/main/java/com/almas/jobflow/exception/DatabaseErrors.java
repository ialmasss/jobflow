package com.almas.jobflow.exception;

import org.springframework.dao.DataIntegrityViolationException;

/** Помощник для разбора ошибок базы данных. */
public final class DatabaseErrors {

    private DatabaseErrors() {
    }

    /**
     * Нарушено ли конкретное ограничение уникальности.
     * PostgreSQL пишет его имя в текст ошибки: duplicate key value violates unique constraint "uk_users_email".
     * Ищем по всей цепочке причин, потому что Spring и Hibernate заворачивают исходную ошибку.
     */
    public static boolean isViolationOf(DataIntegrityViolationException ex, String constraintName) {
        for (Throwable t = ex; t != null; t = t.getCause()) {
            if (t.getMessage() != null && t.getMessage().contains(constraintName)) {
                return true;
            }
        }
        return false;
    }
}
