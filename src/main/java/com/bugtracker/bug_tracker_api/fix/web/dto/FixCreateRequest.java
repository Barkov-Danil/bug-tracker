package com.bugtracker.bug_tracker_api.fix.web.dto;

import jakarta.validation.constraints.NotBlank;

public record FixCreateRequest(
        @NotBlank(message = "Хэш коммита обязателен")
        String commitHash,

        @NotBlank(message = "Описание фикса обязательно")
        String description
) {}