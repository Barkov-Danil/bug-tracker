package com.bugtracker.bug_tracker_api.comment.web.dto;

import jakarta.validation.constraints.NotBlank;

public record CommentCreateRequest(
        @NotBlank(message = "Текст комментария не может быть пустым")
        String text
) {}