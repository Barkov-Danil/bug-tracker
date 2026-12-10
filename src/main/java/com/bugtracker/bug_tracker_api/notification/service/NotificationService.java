package com.bugtracker.bug_tracker_api.notification.service;

import com.bugtracker.bug_tracker_api.common.exception.AccessDeniedException;
import com.bugtracker.bug_tracker_api.common.exception.ResourceNotFoundException;
import com.bugtracker.bug_tracker_api.notification.domain.Notification;
import com.bugtracker.bug_tracker_api.notification.domain.NotificationRecipient;
import com.bugtracker.bug_tracker_api.notification.domain.NotificationType;
import com.bugtracker.bug_tracker_api.notification.repository.NotificationRecipientRepository;
import com.bugtracker.bug_tracker_api.notification.repository.NotificationRepository;
import com.bugtracker.bug_tracker_api.notification.web.dto.NotificationResponse;
import com.bugtracker.bug_tracker_api.ticket.domain.Ticket;
import com.bugtracker.bug_tracker_api.user.domain.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class NotificationService {
    private final NotificationRepository notificationRepository;
    private final NotificationRecipientRepository recipientRepository;

    @Transactional
    public void sendNotification(String message, NotificationType type, Ticket ticket, List<User> recipients) {
        Notification notification = new Notification();
        notification.setMessage(message);
        notification.setType(type);
        notification.setTicket(ticket);

        List<NotificationRecipient> recipientList = recipients.stream()
                .map(user -> {
                    NotificationRecipient nr = new NotificationRecipient();
                    nr.setNotification(notification);
                    nr.setRecipient(user);
                    return nr;
                }).toList();

        notification.setRecipients(recipientList);
        notificationRepository.save(notification);
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getMyNotifications(String email) {
        List<NotificationRecipient> recipients = recipientRepository
                .findAllByRecipientEmailOrderByNotificationCreatedAtDesc(email);

        return recipients.stream()
                .map(nr -> new NotificationResponse(
                        nr.getId(),
                        nr.getNotification().getMessage(),
                        nr.getNotification().getType(),
                        nr.isRead(),
                        nr.getNotification().getCreatedAt(),
                        nr.getNotification().getTicket() != null ? nr.getNotification().getTicket().getId() : null
                ))
                .collect(Collectors.toList());
    }

    @Transactional
    public void markAsRead(UUID recipientId, String userEmail) {
        NotificationRecipient recipient = recipientRepository.findById(recipientId)
                .orElseThrow(() -> new ResourceNotFoundException("Уведомление не найдено"));

        if (!recipient.getRecipient().getEmail().equals(userEmail)) {
            throw new AccessDeniedException("Вы не можете читать чужие уведомления");
        }

        if (!recipient.isRead()) {
            recipient.setRead(true);
            recipient.setReadAt(OffsetDateTime.now(ZoneOffset.UTC));
            recipientRepository.save(recipient);
        }
    }

    @Transactional
    public void markAllAsRead(String email) {
        recipientRepository.markAllAsRead(email, OffsetDateTime.now(ZoneOffset.UTC));
    }
}