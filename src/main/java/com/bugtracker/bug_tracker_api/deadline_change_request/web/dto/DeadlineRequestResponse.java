package com.bugtracker.bug_tracker_api.deadline_change_request.web.dto;

import com.bugtracker.bug_tracker_api.deadline_change_request.domain.DeadlineRequestStatus;
import java.time.OffsetDateTime;
import java.util.UUID;

public record DeadlineRequestResponse(
        UUID id,
        OffsetDateTime requestedDeadline,
        String reason,
        DeadlineRequestStatus status,
        OffsetDateTime createdAt,
        String requestedByEmail
) {}