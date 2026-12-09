package com.bugtracker.bug_tracker_api.fix.service;

import com.bugtracker.bug_tracker_api.common.exception.AccessDeniedException;
import com.bugtracker.bug_tracker_api.common.exception.ConflictException;
import com.bugtracker.bug_tracker_api.common.exception.ResourceNotFoundException;
import com.bugtracker.bug_tracker_api.fix.domain.Fix;
import com.bugtracker.bug_tracker_api.fix.domain.FixStatus;
import com.bugtracker.bug_tracker_api.fix.repository.FixRepository;
import com.bugtracker.bug_tracker_api.fix.web.dto.FixCreateRequest;
import com.bugtracker.bug_tracker_api.fix.web.dto.FixResponse;
import com.bugtracker.bug_tracker_api.fix.web.dto.FixStatusUpdateRequest;
import com.bugtracker.bug_tracker_api.notification.domain.NotificationType;
import com.bugtracker.bug_tracker_api.notification.service.NotificationService;
import com.bugtracker.bug_tracker_api.project.domain.ProjectMember;
import com.bugtracker.bug_tracker_api.project.domain.UserRole;
import com.bugtracker.bug_tracker_api.project.repository.ProjectMemberRepository;
import com.bugtracker.bug_tracker_api.ticket.domain.Ticket;
import com.bugtracker.bug_tracker_api.ticket.domain.TicketStatus;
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

@Service
@RequiredArgsConstructor
public class FixService {

    private final FixRepository fixRepository;
    private final TicketRepository ticketRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;

    @Transactional
    public FixResponse createFix(UUID ticketId, FixCreateRequest request, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Тикет не найден"));

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(ticket.getProject().getId(), user.getId())
                .orElseThrow(() -> new AccessDeniedException("Вы не участник проекта"));

        if (ticket.getProject().getClosedAt() != null) {
            throw new ConflictException("Нельзя прикреплять фиксы в закрытом проекте");
        }

        if (member.getRole() != UserRole.Developer) {
            throw new AccessDeniedException("Только разработчики могут прикреплять фиксы");
        }

        if (ticket.getStatus() == TicketStatus.Closed) {
            throw new ConflictException("Нельзя прикреплять фиксы к закрытому тикету");
        }

        if (ticket.getStatus() == TicketStatus.Free) {
            throw new ConflictException("Сначала возьмите тикет в работу");
        }

        if (fixRepository.existsByTicketIdAndFullCommitHash(ticketId, request.commitHash())) {
            throw new ConflictException("Этот коммит уже прикреплен к этому тикету");
        }

        Fix fix = new Fix();
        fix.setFullCommitHash(request.commitHash());
        fix.setDescription(request.description());
        fix.setTicket(ticket);
        fix.setAuthor(user);
        fix.setStatus(FixStatus.Pending);

        ticket.setStatus(TicketStatus.UnderReview);
        ticketRepository.save(ticket);

        Fix savedFix = fixRepository.save(fix);

        notificationService.sendNotification(
                "Разработчик " + user.getName() + " прикрепил фикс к вашему тикету: " + ticket.getTitle(),
                NotificationType.FixSubmitted,
                ticket,
                List.of(ticket.getAuthor())
        );

        return new FixResponse(
                savedFix.getId(),
                savedFix.getFullCommitHash(),
                savedFix.getDescription(),
                savedFix.getStatus(),
                savedFix.getCreatedAt(),
                savedFix.getAuthor().getEmail()
        );
    }

    @Transactional
    public void updateFixStatus(UUID fixId, FixStatusUpdateRequest request, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Fix fix = fixRepository.findById(fixId)
                .orElseThrow(() -> new ResourceNotFoundException("Фикс не найден"));

        Ticket ticket = fix.getTicket();

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(ticket.getProject().getId(), user.getId())
                .orElseThrow(() -> new AccessDeniedException("Вы не участник проекта"));

        if (member.getRole() != UserRole.Tester) {
            throw new AccessDeniedException("Только тестировщики могут проверять фиксы");
        }

        if (ticket.getStatus() != TicketStatus.UnderReview) {
            throw new ConflictException("Тикет не находится на проверке");
        }

        fix.setStatus(request.status());

        if (request.status() == FixStatus.Accepted) {
            ticket.setStatus(TicketStatus.Closed);
            ticket.setClosedAt(OffsetDateTime.now(ZoneOffset.UTC));

            notificationService.sendNotification(
                    "Ваш фикс по тикету \"" + ticket.getTitle() + "\" принят.",
                    NotificationType.FixAccepted,
                    ticket,
                    List.of(fix.getAuthor())
            );
        } else if (request.status() == FixStatus.Rejected) {
            ticket.setStatus(TicketStatus.InProgress);
            notificationService.sendNotification(
                    "Ваш фикс отклонен. Тикет возвращен в работу: " + ticket.getTitle(),
                    NotificationType.FixRejected,
                    ticket,
                    List.of(fix.getAuthor())
            );
        }

        fixRepository.save(fix);
        ticketRepository.save(ticket);
    }
}