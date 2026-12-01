package com.bugtracker.bug_tracker_api.fix.web.dto;

import com.bugtracker.bug_tracker_api.fix.domain.FixStatus;
import java.time.OffsetDateTime;
import java.util.UUID;

public record FixResponse(
        UUID id,
        String commitHash,
        String description,
        FixStatus status,
        OffsetDateTime createdAt,
        String authorEmail
) {}