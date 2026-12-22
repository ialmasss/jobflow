package com.almas.jobflow.controller;

import com.almas.jobflow.dto.ProfileResponse;
import com.almas.jobflow.dto.ProfileUpdateRequest;
import com.almas.jobflow.service.ProfileService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Профиль того, кто сделал запрос. id в адресе нет: пользователя определяем по токену,
 * поэтому чужой профиль запросить невозможно.
 */
@RestController
@RequestMapping("/api/me")
public class ProfileController {

    private final ProfileService service;

    public ProfileController(ProfileService service) {
        this.service = service;
    }

    @GetMapping
    public ProfileResponse get(Authentication authentication) {
        return service.get(authentication.getName());
    }

    @PutMapping
    public ProfileResponse update(Authentication authentication,
                                  @Valid @RequestBody ProfileUpdateRequest request) {
        return service.update(authentication.getName(), request);
    }
}
