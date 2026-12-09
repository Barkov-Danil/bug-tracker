package com.bugtracker.bug_tracker_api.fix.web.dto;

import com.bugtracker.bug_tracker_api.fix.domain.FixStatus;
import jakarta.validation.constraints.NotNull;

public record FixStatusUpdateRequest(
        @NotNull(message = "Статус обязателен")
        FixStatus status
) {}