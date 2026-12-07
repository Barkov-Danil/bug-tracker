package com.bugtracker.bug_tracker_api.project.web.dto;

import com.bugtracker.bug_tracker_api.project.domain.UserRole;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record InviteMemberRequest(
        @NotBlank(message = "Email обязателен")
        @Email(message = "Некорректный формат email")
        String email,

        @NotNull(message = "Роль обязательна")
        UserRole role
) {}