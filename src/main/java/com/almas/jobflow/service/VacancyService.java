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
        Pageable safePageable = pageable.getPageSize() > MAX_PAGE_SIZE
                ? PageRequest.of(pageable.getPageNumber(), MAX_PAGE_SIZE, pageable.getSort())
                : pageable;
        return repository.findAll(VacancySpecifications.from(filter), safePageable)
                .map(VacancySummaryResponse::from);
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
