package com.almas.jobflow.repository;

import com.almas.jobflow.dto.CityCountResponse;
import com.almas.jobflow.model.Vacancy;
import com.almas.jobflow.model.VacancySource;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;

/**
 * JpaSpecificationExecutor даёт метод findAll(Specification, Pageable) —
 * с его помощью собираем поиск из фильтров, которые прислал пользователь.
 */
public interface VacancyRepository extends JpaRepository<Vacancy, Long>, JpaSpecificationExecutor<Vacancy> {

    List<Vacancy> findBySourceAndExternalIdIn(VacancySource source, Collection<String> externalIds);

    /** Удаляет вакансии источника, которые давно не встречались (их закрыли). */
    @Modifying
    @Query("delete from Vacancy v where v.source = :source and v.lastSeenAt < :before")
    int deleteStale(@Param("source") VacancySource source, @Param("before") Instant before);

    @Query("select distinct v.city from Vacancy v where v.city is not null order by v.city")
    List<String> findAllCities();

    /** Города с числом вакансий: сначала самые большие, при равенстве — по алфавиту. */
    @Query("""
            select new com.almas.jobflow.dto.CityCountResponse(v.city, count(v))
            from Vacancy v
            where v.city is not null
            group by v.city
            order by count(v) desc, v.city""")
    List<CityCountResponse> countByCity();
}
