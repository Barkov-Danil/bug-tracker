package com.bugtracker.bug_tracker_api.deadline_change_request.web.dto;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;

public record DeadlineRequestCreate(
        @NotNull(message = "Новый дедлайн обязателен")
        @Future(message = "Новый дедлайн должен быть в будущем")
        OffsetDateTime requestedDeadline,

        @NotBlank(message = "Причина переноса обязательна")
        String reason
) {}