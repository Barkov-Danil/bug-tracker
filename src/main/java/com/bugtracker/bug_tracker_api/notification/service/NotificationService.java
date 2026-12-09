package com.bugtracker.bug_tracker_api.notification.service;

import com.bugtracker.bug_tracker_api.notification.domain.Notification;
import com.bugtracker.bug_tracker_api.notification.domain.NotificationRecipient;
import com.bugtracker.bug_tracker_api.notification.domain.NotificationType;
import com.bugtracker.bug_tracker_api.notification.repository.NotificationRecipientRepository;
import com.bugtracker.bug_tracker_api.notification.repository.NotificationRepository;
import com.bugtracker.bug_tracker_api.notification.web.dto.NotificationResponse;
import com.bugtracker.bug_tracker_api.ticket.domain.Ticket;
import com.bugtracker.bug_tracker_api.ticket.repository.TicketRepository;
import com.bugtracker.bug_tracker_api.user.domain.User;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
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
                .findAllByUserEmailOrderByNotificationCreatedAtDesc(email);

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
}