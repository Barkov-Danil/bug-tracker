package com.bugtracker.bug_tracker_api.auth.web.dto;

public record AuthResponse(String accessToken, String refreshToken) {}