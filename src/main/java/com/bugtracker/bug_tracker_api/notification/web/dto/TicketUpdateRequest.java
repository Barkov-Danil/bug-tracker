package com.bugtracker.bug_tracker_api.notification.web.dto;

import com.bugtracker.bug_tracker_api.ticket.domain.TicketPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record TicketUpdateRequest(
        @NotBlank(message = "Заголовок не может быть пустым")
        String title,

        @NotBlank(message = "Описание не может быть пустым")
        String description,

        @NotNull(message = "Приоритет обязателен")
        TicketPriority priority
) {}