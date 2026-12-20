package com.almas.jobflow.service;

import com.almas.jobflow.dto.VacancyResponse;
import com.almas.jobflow.dto.VacancySearchFilter;
import com.almas.jobflow.dto.VacancySummaryResponse;
import com.almas.jobflow.exception.ResourceNotFoundException;
import com.almas.jobflow.repository.VacancyRepository;
import com.almas.jobflow.repository.VacancySpecifications;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class VacancyService {

    /** Защита: нельзя запросить миллион вакансий одной страницей. */
    static final int MAX_PAGE_SIZE = 100;

    private final VacancyRepository repository;

    public VacancyService(VacancyRepository repository) {
        this.repository = repository;
    }

    public Page<VacancySummaryResponse> search(VacancySearchFilter filter, Pageable pageable) {
        int size = Math.min(pageable.getPageSize(), MAX_PAGE_SIZE);
        Pageable safePageable = PageRequest.of(pageable.getPageNumber(), size, nullsLast(pageable.getSort()));
        return repository.findAll(VacancySpecifications.from(filter), safePageable)
                .map(VacancySummaryResponse::from);
    }

    /**
     * Пустые значения (нет зарплаты, нет даты) — всегда в конце списка.
     * Без этого PostgreSQL при сортировке по убыванию ставит NULL в начало,
     * и «сначала дорогие» показывал бы первыми вакансии без зарплаты.
     */
    static Sort nullsLast(Sort sort) {
        return Sort.by(sort.stream().map(Sort.Order::nullsLast).toList());
    }

    public VacancyResponse getById(Long id) {
        return repository.findById(id)
                .map(VacancyResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Vacancy not found"));
    }

    public List<String> getCities() {
        return repository.findAllCities();
    }
}
