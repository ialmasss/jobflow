package com.almas.jobflow.dto;

/**
 * Город и сколько в нём сейчас вакансий — для фильтра «Алматы 512».
 * Hibernate создаёт этот record прямо в запросе (select new ...), поэтому count — long.
 */
public record CityCountResponse(String city, long count) {
}
