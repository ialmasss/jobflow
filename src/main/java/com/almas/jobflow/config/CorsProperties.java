package com.almas.jobflow.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

import java.util.List;

/**
 * С каких сайтов браузеру разрешено обращаться к нашему API (префикс jobflow.cors).
 *
 * Браузер по умолчанию запрещает странице с одного адреса (например, фронтенд на
 * http://localhost:5173) читать ответы сервера с другого адреса (наш API на :8080).
 * CORS — это способ сервера сказать браузеру: «этому сайту можно».
 *
 * В application.properties адреса перечисляются через запятую. Можно использовать *
 * для поддоменов, например https://jobflow-*.vercel.app (превью-сборки Vercel).
 */
@ConfigurationProperties("jobflow.cors")
public record CorsProperties(
        /** По умолчанию — адрес фронтенда при локальной разработке (Vite). */
        @DefaultValue("http://localhost:5173") List<String> allowedOrigins
) {
}
