package com.bugtracker.bug_tracker_api.ticket.web.dto;

import com.bugtracker.bug_tracker_api.comment.web.dto.CommentResponse;
import com.bugtracker.bug_tracker_api.fix.web.dto.FixResponse;
import com.bugtracker.bug_tracker_api.ticket.domain.TicketPriority;
import com.bugtracker.bug_tracker_api.ticket.domain.TicketStatus;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record TicketDetailsResponse(
        UUID id,
        String title,
        String description,
        TicketStatus status,
        TicketPriority priority,
        OffsetDateTime deadline,
        OffsetDateTime createdAt,
        OffsetDateTime closedAt,
        String authorEmail,
        List<String> assigneeEmails,

        List<FixResponse> fixes,
        List<CommentResponse> comments
) {}