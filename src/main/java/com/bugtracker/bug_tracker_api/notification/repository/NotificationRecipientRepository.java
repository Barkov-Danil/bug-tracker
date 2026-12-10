package com.bugtracker.bug_tracker_api.notification.repository;

import com.bugtracker.bug_tracker_api.notification.domain.NotificationRecipient;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public interface NotificationRecipientRepository extends JpaRepository<NotificationRecipient, UUID> {

    List<NotificationRecipient> findAllByRecipientEmailOrderByNotificationCreatedAtDesc(String email);

    @Modifying
    @Query("UPDATE NotificationRecipient nr SET nr.isRead = true, nr.readAt = :now WHERE nr.recipient.email = :email AND nr.isRead = false")
    void markAllAsRead(@Param("email") String email, @Param("now") OffsetDateTime now);
}