package com.bugtracker.bug_tracker_api.notification.repository;

import com.bugtracker.bug_tracker_api.notification.domain.NotificationRecipient;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface NotificationRecipientRepository extends JpaRepository<NotificationRecipient, UUID> {

    List<NotificationRecipient> findAllByUserEmailOrderByNotificationCreatedAtDesc(String email);
}