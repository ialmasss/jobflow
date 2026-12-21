package com.almas.jobflow.service;

import com.almas.jobflow.dto.CityCountResponse;
import com.almas.jobflow.dto.VacancyResponse;
import com.almas.jobflow.dto.VacancySearchFilter;
import com.almas.jobflow.dto.VacancySummaryResponse;
import com.almas.jobflow.exception.ResourceNotFoundException;
import com.almas.jobflow.exception.UnknownSortPropertyException;
import com.almas.jobflow.repository.VacancyRepository;
import com.almas.jobflow.repository.VacancySpecifications;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class VacancyService {

    /** Защита: нельзя запросить миллион вакансий одной страницей. */
    static final int MAX_PAGE_SIZE = 100;

    /** По каким полям можно сортировать — только те, что описаны в docs/api.md. */
    static final Set<String> SORTABLE_PROPERTIES = Set.of("publishedAt", "salaryFrom");

    private final VacancyRepository repository;

    public VacancyService(VacancyRepository repository) {
        this.repository = repository;
    }

    public Page<VacancySummaryResponse> search(VacancySearchFilter filter, Pageable pageable) {
        int size = Math.min(pageable.getPageSize(), MAX_PAGE_SIZE);
        Pageable safePageable = PageRequest.of(pageable.getPageNumber(), size, stableSort(pageable.getSort()));
        return repository.findAll(VacancySpecifications.from(filter), safePageable)
                .map(VacancySummaryResponse::from);
    }

    /**
     * Превращает сортировку из запроса в надёжную:
     * 1. Разрешены только поля из договора, иначе 400 (служебные поля наружу не показываем).
     * 2. Пустые значения (нет зарплаты, нет даты) — всегда в конце списка. Без этого PostgreSQL
     *    при сортировке по убыванию ставит NULL в начало.
     * 3. Последним добавляем id. У многих вакансий одинаковая дата или нет зарплаты, и тогда
     *    PostgreSQL может отдавать их в разном порядке при каждом запросе. Страницы режутся
     *    по-разному — одни вакансии повторяются, другие пропадают (BUG-001). id у всех разный,
     *    поэтому с ним порядок всегда один и тот же.
     */
    static Sort stableSort(Sort requested) {
        List<Sort.Order> orders = new ArrayList<>();
        for (Sort.Order order : requested) {
            if (!SORTABLE_PROPERTIES.contains(order.getProperty())) {
                throw new UnknownSortPropertyException(order.getProperty());
            }
            orders.add(order.nullsLast());
        }
        orders.add(Sort.Order.desc("id"));
        return Sort.by(orders);
    }

    public VacancyResponse getById(Long id) {
        return repository.findById(id)
                .map(VacancyResponse::from)
                .orElseThrow(() -> new ResourceNotFoundException("Vacancy not found"));
    }

    public List<String> getCities() {
        return repository.findAllCities();
    }

    public List<CityCountResponse> getCityCounts() {
        return repository.countByCity();
    }
}
