package com.bugtracker.bug_tracker_api.deadline_change_request.service;

import com.bugtracker.bug_tracker_api.common.exception.AccessDeniedException;
import com.bugtracker.bug_tracker_api.common.exception.ConflictException;
import com.bugtracker.bug_tracker_api.common.exception.ResourceNotFoundException;
import com.bugtracker.bug_tracker_api.deadline_change_request.domain.DeadlineChangeRequest;
import com.bugtracker.bug_tracker_api.deadline_change_request.domain.DeadlineRequestStatus;
import com.bugtracker.bug_tracker_api.deadline_change_request.repository.DeadlineChangeRequestRepository;
import com.bugtracker.bug_tracker_api.deadline_change_request.web.dto.DeadlineRequestCreate;
import com.bugtracker.bug_tracker_api.deadline_change_request.web.dto.DeadlineRequestResponse;
import com.bugtracker.bug_tracker_api.deadline_change_request.web.dto.DeadlineRequestReview;
import com.bugtracker.bug_tracker_api.notification.domain.NotificationType;
import com.bugtracker.bug_tracker_api.notification.service.NotificationService;
import com.bugtracker.bug_tracker_api.project.domain.ProjectMember;
import com.bugtracker.bug_tracker_api.project.domain.UserRole;
import com.bugtracker.bug_tracker_api.project.repository.ProjectMemberRepository;
import com.bugtracker.bug_tracker_api.ticket.domain.Ticket;
import com.bugtracker.bug_tracker_api.ticket.repository.TicketRepository;
import com.bugtracker.bug_tracker_api.user.domain.User;
import com.bugtracker.bug_tracker_api.user.repository.UserRepository;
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
public class DeadlineChangeRequestService {

    private final DeadlineChangeRequestRepository requestRepository;
    private final TicketRepository ticketRepository;
    private final UserRepository userRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final NotificationService notificationService;

    @Transactional
    public DeadlineRequestResponse createRequest(UUID ticketId, DeadlineRequestCreate request, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Тикет не найден"));

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(ticket.getProject().getId(), user.getId())
                .orElseThrow(() -> new AccessDeniedException("Вы не участник проекта"));

        if (member.getRole() != UserRole.Developer) {
            throw new AccessDeniedException("Только разработчики могут создавать заявки на изменение дедлайна. " +
                    "Тестировщики могут менять дедлайн напрямую.");
        }

        if (!ticket.getAssignees().contains(user)) {
            throw new AccessDeniedException("Вы не можете запросить изменение дедлайна, так как не работаете над этим " +
                    "тикетом. Сначала возьмите его в работу.");
        }

        DeadlineChangeRequest deadlineRequest = new DeadlineChangeRequest();
        deadlineRequest.setRequestedDeadline(request.requestedDeadline());
        deadlineRequest.setReason(request.reason());
        deadlineRequest.setStatus(DeadlineRequestStatus.Pending);
        deadlineRequest.setTicket(ticket);
        deadlineRequest.setAuthor(user);
        deadlineRequest.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));

        requestRepository.save(deadlineRequest);

        notificationService.sendNotification(
                user.getName() + " просит изменить дедлайн тикета '" + ticket.getTitle() + "'",
                NotificationType.DeadlineRequested,
                ticket,
                List.of(ticket.getProject().getAuthor())
        );

        return mapToResponse(deadlineRequest);
    }

    @Transactional
    public void reviewRequest(UUID requestId, DeadlineRequestReview reviewRequest, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        DeadlineChangeRequest deadlineRequest = requestRepository.findById(requestId)
                .orElseThrow(() -> new ResourceNotFoundException("Заявка не найдена"));

        Ticket ticket = deadlineRequest.getTicket();

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(ticket.getProject().getId(), user.getId())
                .orElseThrow(() -> new AccessDeniedException("Вы не участник проекта"));

        if (member.getRole() != UserRole.Tester) {
            throw new AccessDeniedException("Только тестировщики могут рассматривать заявки");
        }

        if (deadlineRequest.getStatus() != DeadlineRequestStatus.Pending) {
            throw new ConflictException("Заявка уже рассмотрена");
        }

        if (reviewRequest.approve()) {
            deadlineRequest.setStatus(DeadlineRequestStatus.Approved);
            ticket.setDeadline(deadlineRequest.getRequestedDeadline());

            notificationService.sendNotification(
                    "Ваш запрос на изменение дедлайна одобрен",
                    NotificationType.DeadlineApproved,
                    ticket,
                    List.of(deadlineRequest.getAuthor())
            );
        } else {
            if (reviewRequest.rejectionReason() == null || reviewRequest.rejectionReason().isBlank()) {
                throw new RuntimeException("Причина отказа обязательна");
            }

            deadlineRequest.setStatus(DeadlineRequestStatus.Rejected);
            deadlineRequest.setRejectionReason(reviewRequest.rejectionReason());

            notificationService.sendNotification(
                    "Ваш запрос на изменение дедлайна отклонен. Причина: " + reviewRequest.rejectionReason(),
                    NotificationType.DeadlineRejected,
                    ticket,
                    List.of(deadlineRequest.getAuthor())
            );
        }

        deadlineRequest.setReviewer(user);
        requestRepository.save(deadlineRequest);
        ticketRepository.save(ticket);
    }

    @Transactional(readOnly = true)
    public List<DeadlineRequestResponse> getPendingRequests(UUID projectId, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        if (!projectMemberRepository.existsByProjectIdAndUserId(projectId, user.getId())) {
            throw new AccessDeniedException("Вы не участник проекта");
        }

        List<DeadlineChangeRequest> requests = requestRepository
                .findAllByTicketProjectIdAndStatus(projectId, DeadlineRequestStatus.Pending);

        return requests.stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    private DeadlineRequestResponse mapToResponse(DeadlineChangeRequest req) {
        return new DeadlineRequestResponse(
                req.getId(),
                req.getRequestedDeadline(),
                req.getReason(),
                req.getStatus(),
                req.getCreatedAt(),
                req.getAuthor().getEmail()
        );
    }
}