package com.almas.jobflow.repository;

import com.almas.jobflow.dto.VacancySearchFilter;
import com.almas.jobflow.model.ExperienceLevel;
import com.almas.jobflow.model.Vacancy;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

/**
 * Specification — это кусочек условия WHERE. Мы добавляем только те условия,
 * которые пользователь реально указал, и склеиваем их через AND.
 * Внутри одного фильтра с несколькими значениями (город, опыт) — IN, то есть «ИЛИ».
 * Например, q=java&remote=true превратится в:
 *   WHERE (lower(title) LIKE '%java%' OR ...) AND remote = true
 */
public final class VacancySpecifications {

    private VacancySpecifications() {
    }

    public static Specification<Vacancy> from(VacancySearchFilter filter) {
        List<Specification<Vacancy>> parts = new ArrayList<>();

        if (filter.q() != null && !filter.q().isBlank()) {
            String pattern = "%" + escapeLike(filter.q().trim().toLowerCase(Locale.ROOT)) + "%";
            parts.add((root, query, cb) -> cb.or(
                    cb.like(cb.lower(root.get("title")), pattern, '\\'),
                    cb.like(cb.lower(root.get("companyName")), pattern, '\\'),
                    cb.like(cb.lower(root.get("skills")), pattern, '\\')));
        }
        // Несколько городов — «ИЛИ»: WHERE lower(city) IN ('алматы', 'астана').
        // Пустые значения (?city=) пропускаем, как и раньше.
        List<String> cities = filter.city() == null ? List.of() : filter.city().stream()
                .filter(city -> city != null && !city.isBlank())
                .map(city -> city.trim().toLowerCase(Locale.ROOT))
                .distinct()
                .toList();
        if (!cities.isEmpty()) {
            parts.add((root, query, cb) -> cb.lower(root.get("city")).in(cities));
        }
        if (filter.remote() != null) {
            parts.add((root, query, cb) -> cb.equal(root.get("remote"), filter.remote()));
        }
        // Несколько уровней опыта — тоже «ИЛИ». Пустой ?experience= превращается в null — пропускаем.
        List<ExperienceLevel> levels = filter.experience() == null ? List.of() : filter.experience().stream()
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        if (!levels.isEmpty()) {
            parts.add((root, query, cb) -> root.get("experience").in(levels));
        }
        if (filter.source() != null) {
            parts.add((root, query, cb) -> cb.equal(root.get("source"), filter.source()));
        }
        if (filter.salaryFrom() != null) {
            // Подходит, если верхняя граница (или нижняя, когда верхней нет) не меньше желаемой.
            parts.add((root, query, cb) -> cb.greaterThanOrEqualTo(
                    cb.coalesce(root.get("salaryTo"), root.get("salaryFrom")), filter.salaryFrom()));
        }

        return Specification.allOf(parts);
    }

    /** Чтобы символы % и _ в запросе пользователя искались буквально. */
    private static String escapeLike(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
