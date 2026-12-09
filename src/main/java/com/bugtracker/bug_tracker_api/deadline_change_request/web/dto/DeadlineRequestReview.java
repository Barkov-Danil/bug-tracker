package com.bugtracker.bug_tracker_api.deadline_change_request.web.dto;

import jakarta.validation.constraints.NotNull;

public record DeadlineRequestReview(
        @NotNull(message = "Решение обязательно")
        Boolean approve,

        String rejectionReason
) {}