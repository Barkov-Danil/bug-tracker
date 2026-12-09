package com.bugtracker.bug_tracker_api.comment.web.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record CommentResponse(
        UUID id,
        String text,
        OffsetDateTime createdAt,
        String authorEmail
) {}