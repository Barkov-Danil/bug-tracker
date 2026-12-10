package com.bugtracker.bug_tracker_api.project.web.dto;

import com.bugtracker.bug_tracker_api.project.domain.UserRole;
import java.util.UUID;

public record ProjectMemberResponse(
        UUID userId,
        String email,
        String name,
        String surname,
        UserRole role
) {}