package com.almas.jobflow.controller;

import com.almas.jobflow.dto.CityCountResponse;
import com.almas.jobflow.dto.VacancyResponse;
import com.almas.jobflow.dto.VacancySearchFilter;
import com.almas.jobflow.dto.VacancySummaryResponse;
import com.almas.jobflow.service.VacancyService;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.data.web.PagedModel;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Публичные эндпоинты вакансий — смотреть их можно без входа в аккаунт.
 *
 * Пример: GET /api/vacancies?q=java&city=Алматы&city=Астана&remote=false&page=0&size=20&sort=publishedAt,desc
 */
@RestController
@RequestMapping("/api/vacancies")
public class VacancyController {

    private final VacancyService service;

    public VacancyController(VacancyService service) {
        this.service = service;
    }

    /** Spring сам соберёт VacancySearchFilter из параметров запроса ?q=...&city=... */
    @GetMapping
    public PagedModel<VacancySummaryResponse> search(
            VacancySearchFilter filter,
            @PageableDefault(size = 20, sort = "publishedAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return new PagedModel<>(service.search(filter, pageable));
    }

    @GetMapping("/{id}")
    public VacancyResponse getById(@PathVariable Long id) {
        return service.getById(id);
    }

    /** Список городов для выпадающего фильтра на сайте. */
    @GetMapping("/cities")
    public List<String> getCities() {
        return service.getCities();
    }

    /**
     * Города с числом вакансий («Алматы 512») для фильтра на desktop.
     * Отдельный адрес, чтобы не ломать формат /cities — его уже использует фронтенд.
     */
    @GetMapping("/cities/counts")
    public List<CityCountResponse> getCityCounts() {
        return service.getCityCounts();
    }
}
