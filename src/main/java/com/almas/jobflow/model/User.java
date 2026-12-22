package com.almas.jobflow.model;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    /** Имя, которое показываем в интерфейсе. */
    @Column(nullable = false)
    private String username;

    @Column(nullable = false)
    private String password;

    // --- Профиль (S11) ---

    @Enumerated(EnumType.STRING)
    @Column(length = 32)
    private Direction direction;

    @Enumerated(EnumType.STRING)
    @Column(length = 32)
    private CareerLevel level;

    @Column(length = 100)
    private String city;

    private String githubUrl;

    private String linkedinUrl;

    /** Язык интерфейса: kk, ru или en. */
    @Column(nullable = false, length = 2)
    private String language = "ru";

    /**
     * @ElementCollection — список простых значений в отдельной таблице user_skill.
     * @OrderColumn — сохраняет порядок навыков (колонка position).
     */
    @ElementCollection
    @CollectionTable(name = "user_skill", joinColumns = @JoinColumn(name = "user_id"))
    @OrderColumn(name = "position")
    @Column(name = "skill", length = 50, nullable = false)
    private List<String> skills = new ArrayList<>();

    public User() {
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getPassword() {
        return password;
    }

    public void setPassword(String password) {
        this.password = password;
    }

    public Direction getDirection() {
        return direction;
    }

    public void setDirection(Direction direction) {
        this.direction = direction;
    }

    public CareerLevel getLevel() {
        return level;
    }

    public void setLevel(CareerLevel level) {
        this.level = level;
    }

    public String getCity() {
        return city;
    }

    public void setCity(String city) {
        this.city = city;
    }

    public String getGithubUrl() {
        return githubUrl;
    }

    public void setGithubUrl(String githubUrl) {
        this.githubUrl = githubUrl;
    }

    public String getLinkedinUrl() {
        return linkedinUrl;
    }

    public void setLinkedinUrl(String linkedinUrl) {
        this.linkedinUrl = linkedinUrl;
    }

    public String getLanguage() {
        return language;
    }

    public void setLanguage(String language) {
        this.language = language;
    }

    public List<String> getSkills() {
        return skills;
    }

    /** Меняем содержимое, а не сам список: так Hibernate корректно обновит таблицу user_skill. */
    public void setSkills(List<String> skills) {
        this.skills.clear();
        this.skills.addAll(skills);
    }
}
