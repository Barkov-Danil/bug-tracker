package com.bugtracker.bug_tracker_api.notification.web;

import com.bugtracker.bug_tracker_api.notification.service.NotificationService;
import com.bugtracker.bug_tracker_api.notification.web.dto.NotificationResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    public List<NotificationResponse> getMyNotifications(@AuthenticationPrincipal Jwt jwt) {
        String userEmail = jwt.getSubject();
        return notificationService.getMyNotifications(userEmail);
    }

    @PatchMapping("/read-all")
    public ResponseEntity<String> markAllAsRead(@AuthenticationPrincipal Jwt jwt) {
        notificationService.markAllAsRead(jwt.getSubject());
        return ResponseEntity.ok("Все уведомления прочитаны");
    }
}