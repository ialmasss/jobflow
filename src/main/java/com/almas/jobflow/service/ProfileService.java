package com.almas.jobflow.service;

import com.almas.jobflow.dto.ProfileResponse;
import com.almas.jobflow.dto.ProfileUpdateRequest;
import com.almas.jobflow.exception.ResourceNotFoundException;
import com.almas.jobflow.model.User;
import com.almas.jobflow.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Профиль текущего пользователя.
 * @Transactional нужен, потому что навыки лежат в отдельной таблице и
 * загружаются из базы только при обращении к ним — это должно случиться, пока открыта транзакция.
 */
@Service
@Transactional
public class ProfileService {

    private final UserRepository userRepository;

    public ProfileService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public ProfileResponse get(String email) {
        return ProfileResponse.from(findOrThrow(email));
    }

    public ProfileResponse update(String email, ProfileUpdateRequest request) {
        User user = findOrThrow(email);
        user.setUsername(request.username().trim());
        user.setDirection(request.direction());
        user.setLevel(request.level());
        user.setCity(blankToNull(request.city()));
        user.setGithubUrl(blankToNull(request.githubUrl()));
        user.setLinkedinUrl(blankToNull(request.linkedinUrl()));
        user.setSkills(cleanSkills(request.skills()));
        if (request.language() != null) {
            user.setLanguage(request.language());
        }
        // save() не нужен: внутри транзакции Hibernate сам запишет изменения объекта в базу.
        return ProfileResponse.from(user);
    }

    /** Убирает пробелы по краям и повторы ("Java" и "java" — один навык, остаётся первый). */
    static List<String> cleanSkills(List<String> skills) {
        if (skills == null) {
            return List.of();
        }
        Map<String, String> unique = new LinkedHashMap<>();
        for (String skill : skills) {
            String trimmed = skill.trim();
            unique.putIfAbsent(trimmed.toLowerCase(Locale.ROOT), trimmed);
        }
        return new ArrayList<>(unique.values());
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private User findOrThrow(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }
}
