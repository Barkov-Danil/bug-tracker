package com.bugtracker.bug_tracker_api.notification.repository;

import com.bugtracker.bug_tracker_api.notification.domain.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface NotificationRepository extends JpaRepository<Notification, UUID> {
}