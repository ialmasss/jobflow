package com.almas.jobflow.exception;

/** Сортировка по полю, которого нет в договоре API → 400. */
public class UnknownSortPropertyException extends RuntimeException {

    private final String property;

    public UnknownSortPropertyException(String property) {
        super("Unknown sort property '" + property + "'");
        this.property = property;
    }

    public String getProperty() {
        return property;
    }
}
