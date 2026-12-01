package com.bugtracker.bug_tracker_api.ticket.web.dto;

import com.bugtracker.bug_tracker_api.ticket.domain.TicketPriority;
import com.bugtracker.bug_tracker_api.ticket.domain.TicketStatus;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record TicketResponse(
        UUID id,
        String title,
        String description,
        TicketStatus status,
        TicketPriority priority,
        OffsetDateTime deadline,
        OffsetDateTime createdAt,
        String authorEmail,
        List<String> assigneeEmails
) {}