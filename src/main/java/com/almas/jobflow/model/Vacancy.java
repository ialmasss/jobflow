package com.almas.jobflow.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

import java.time.Instant;

/**
 * Вакансия, загруженная с внешнего сайта (hh.kz, Remotive, ...).
 * Пара (source, externalId) уникальна: так при повторной загрузке
 * мы обновляем старую запись, а не создаём дубликат.
 */
@Entity
public class Vacancy {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private VacancySource source;

    /** id вакансии на сайте-источнике */
    @Column(nullable = false, length = 128)
    private String externalId;

    @Column(nullable = false, length = 500)
    private String title;

    private String companyName;

    @Column(length = 1000)
    private String companyLogo;

    private String city;

    @Column(nullable = false)
    private boolean remote;

    /** Ограничения по локации, например "Worldwide" или "USA only" */
    @Column(length = 500)
    private String locationNote;

    private Integer salaryFrom;

    private Integer salaryTo;

    @Column(length = 8)
    private String salaryCurrency;

    /** Зарплата текстом, если источник не даёт чисел (например "$80k - $100k") */
    private String salaryText;

    @Enumerated(EnumType.STRING)
    @Column(length = 32)
    private ExperienceLevel experience;

    private String employmentType;

    /** Навыки через запятую: "java, spring, docker" */
    @Column(length = 2000)
    private String skills;

    @Column(columnDefinition = "TEXT")
    private String description;

    /** Ссылка на оригинал вакансии — туда пользователь идёт откликаться */
    @Column(nullable = false, length = 1000)
    private String url;

    private Instant publishedAt;

    /** Когда мы последний раз видели вакансию у источника. Старые удаляем. */
    @Column(nullable = false)
    private Instant lastSeenAt;

    public Vacancy() {
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public VacancySource getSource() { return source; }
    public void setSource(VacancySource source) { this.source = source; }

    public String getExternalId() { return externalId; }
    public void setExternalId(String externalId) { this.externalId = externalId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getCompanyName() { return companyName; }
    public void setCompanyName(String companyName) { this.companyName = companyName; }

    public String getCompanyLogo() { return companyLogo; }
    public void setCompanyLogo(String companyLogo) { this.companyLogo = companyLogo; }

    public String getCity() { return city; }
    public void setCity(String city) { this.city = city; }

    public boolean isRemote() { return remote; }
    public void setRemote(boolean remote) { this.remote = remote; }

    public String getLocationNote() { return locationNote; }
    public void setLocationNote(String locationNote) { this.locationNote = locationNote; }

    public Integer getSalaryFrom() { return salaryFrom; }
    public void setSalaryFrom(Integer salaryFrom) { this.salaryFrom = salaryFrom; }

    public Integer getSalaryTo() { return salaryTo; }
    public void setSalaryTo(Integer salaryTo) { this.salaryTo = salaryTo; }

    public String getSalaryCurrency() { return salaryCurrency; }
    public void setSalaryCurrency(String salaryCurrency) { this.salaryCurrency = salaryCurrency; }

    public String getSalaryText() { return salaryText; }
    public void setSalaryText(String salaryText) { this.salaryText = salaryText; }

    public ExperienceLevel getExperience() { return experience; }
    public void setExperience(ExperienceLevel experience) { this.experience = experience; }

    public String getEmploymentType() { return employmentType; }
    public void setEmploymentType(String employmentType) { this.employmentType = employmentType; }

    public String getSkills() { return skills; }
    public void setSkills(String skills) { this.skills = skills; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getUrl() { return url; }
    public void setUrl(String url) { this.url = url; }

    public Instant getPublishedAt() { return publishedAt; }
    public void setPublishedAt(Instant publishedAt) { this.publishedAt = publishedAt; }

    public Instant getLastSeenAt() { return lastSeenAt; }
    public void setLastSeenAt(Instant lastSeenAt) { this.lastSeenAt = lastSeenAt; }
}
