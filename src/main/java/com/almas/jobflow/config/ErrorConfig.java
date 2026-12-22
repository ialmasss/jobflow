package com.almas.jobflow.config;

import org.springframework.boot.webmvc.error.DefaultErrorAttributes;
import org.springframework.boot.webmvc.error.ErrorAttributes;
import org.springframework.boot.web.error.ErrorAttributeOptions;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.context.request.WebRequest;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Ошибки, которые не поймал наш GlobalExceptionHandler (неизвестный адрес, неверный метод,
 * неожиданное падение), Spring пересылает на внутренний адрес /error. Там стандартный
 * контроллер Spring Boot собирает тело ответа из этих «атрибутов ошибки».
 *
 * По умолчанию тело — {"timestamp":..., "status":..., "error":..., "path":...}.
 * Оставляем только "error", чтобы формат совпадал с остальными ошибками API: {"error": "Not Found"}.
 * Текст исключения и стек наружу не отдаём — это может подсказать злоумышленнику, как устроен сервер.
 */
@Configuration
public class ErrorConfig {

    @Bean
    public ErrorAttributes errorAttributes() {
        return new DefaultErrorAttributes() {
            @Override
            public Map<String, Object> getErrorAttributes(WebRequest webRequest, ErrorAttributeOptions options) {
                Map<String, Object> defaults = super.getErrorAttributes(webRequest, options);
                Map<String, Object> body = new LinkedHashMap<>();
                // "error" — стандартная фраза HTTP-статуса: "Not Found", "Method Not Allowed"...
                body.put("error", defaults.getOrDefault("error", "Error"));
                return body;
            }
        };
    }
}
