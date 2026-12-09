package com.bugtracker.bug_tracker_api.ticket.web.dto;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;

public record TicketDeadlineUpdateRequest(
        @NotNull(message = "Дедлайн обязателен")
        @Future(message = "Дедлайн должен быть в будущем")
        OffsetDateTime deadline
) {}