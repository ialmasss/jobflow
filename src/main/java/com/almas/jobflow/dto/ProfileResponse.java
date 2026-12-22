package com.almas.jobflow.dto;

import com.almas.jobflow.model.CareerLevel;
import com.almas.jobflow.model.Direction;
import com.almas.jobflow.model.User;

import java.util.List;

/** Профиль текущего пользователя (GET/PUT /api/me). Пароль сюда никогда не попадает. */
public record ProfileResponse(
        String email,
        String username,
        Direction direction,
        List<String> skills,
        CareerLevel level,
        String city,
        String githubUrl,
        String linkedinUrl,
        String language
) {

    public static ProfileResponse from(User user) {
        return new ProfileResponse(
                user.getEmail(), user.getUsername(), user.getDirection(),
                List.copyOf(user.getSkills()), user.getLevel(), user.getCity(),
                user.getGithubUrl(), user.getLinkedinUrl(), user.getLanguage());
    }
}
