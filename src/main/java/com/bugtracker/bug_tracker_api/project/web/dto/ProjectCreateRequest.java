package com.bugtracker.bug_tracker_api.project.web.dto;

import jakarta.validation.constraints.NotBlank;

public record ProjectCreateRequest(
        @NotBlank(message = "Название проекта обязательно")
        String name,

        @NotBlank(message = "Описание обязательно")
        String description,

        @NotBlank(message = "Ссылка на репозиторий обязательна")
        String linkToRepo
) {}