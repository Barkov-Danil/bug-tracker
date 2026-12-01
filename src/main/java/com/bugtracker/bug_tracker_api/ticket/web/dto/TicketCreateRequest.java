package com.bugtracker.bug_tracker_api.ticket.web.dto;

import com.bugtracker.bug_tracker_api.ticket.domain.TicketPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;

public record TicketCreateRequest(
        @NotBlank(message = "Заголовок обязателен")
        String title,

        @NotBlank(message = "Описание обязательно")
        String description,

        @NotNull(message = "Приоритет обязателен")
        TicketPriority priority,

        @NotNull(message = "Дедлайн обязателен")
        OffsetDateTime deadline
) {}