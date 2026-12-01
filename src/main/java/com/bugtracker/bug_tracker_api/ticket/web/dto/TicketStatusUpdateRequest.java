package com.bugtracker.bug_tracker_api.ticket.web.dto;

import com.bugtracker.bug_tracker_api.ticket.domain.TicketStatus;

public record TicketStatusUpdateRequest(TicketStatus status) {}
