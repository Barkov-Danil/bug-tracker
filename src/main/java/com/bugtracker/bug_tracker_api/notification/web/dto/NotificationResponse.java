package com.bugtracker.bug_tracker_api.notification.web.dto;

import com.bugtracker.bug_tracker_api.notification.domain.NotificationType;
import java.time.OffsetDateTime;
import java.util.UUID;

public record NotificationResponse(
        UUID id,
        String message,
        NotificationType type,
        boolean isRead,
        OffsetDateTime createdAt,
        UUID ticketId
) {}