package com.bugtracker.bug_tracker_api.ticket.service;

import com.bugtracker.bug_tracker_api.comment.repository.CommentRepository;
import com.bugtracker.bug_tracker_api.comment.web.dto.CommentResponse;
import com.bugtracker.bug_tracker_api.common.exception.AccessDeniedException;
import com.bugtracker.bug_tracker_api.common.exception.ConflictException;
import com.bugtracker.bug_tracker_api.common.exception.ResourceNotFoundException;
import com.bugtracker.bug_tracker_api.fix.repository.FixRepository;
import com.bugtracker.bug_tracker_api.fix.web.dto.FixResponse;
import com.bugtracker.bug_tracker_api.notification.domain.NotificationType;
import com.bugtracker.bug_tracker_api.notification.service.NotificationService;
import com.bugtracker.bug_tracker_api.notification.web.dto.TicketUpdateRequest;
import com.bugtracker.bug_tracker_api.project.domain.Project;
import com.bugtracker.bug_tracker_api.project.domain.ProjectMember;
import com.bugtracker.bug_tracker_api.project.domain.UserRole;
import com.bugtracker.bug_tracker_api.project.repository.ProjectMemberRepository;
import com.bugtracker.bug_tracker_api.project.repository.ProjectRepository;
import com.bugtracker.bug_tracker_api.ticket.domain.Ticket;
import com.bugtracker.bug_tracker_api.ticket.domain.TicketPriority;
import com.bugtracker.bug_tracker_api.ticket.domain.TicketStatus;
import com.bugtracker.bug_tracker_api.ticket.repository.TicketRepository;
import com.bugtracker.bug_tracker_api.ticket.web.dto.TicketCreateRequest;
import com.bugtracker.bug_tracker_api.ticket.web.dto.TicketDetailsResponse;
import com.bugtracker.bug_tracker_api.ticket.web.dto.TicketResponse;
import com.bugtracker.bug_tracker_api.user.domain.User;
import com.bugtracker.bug_tracker_api.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TicketService {

    private final TicketRepository ticketRepository;
    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final FixRepository fixRepository;
    private final CommentRepository commentRepository;

    @Transactional
    public TicketResponse createTicket(UUID projectId, TicketCreateRequest request, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Проект не найден"));

        if (project.getClosedAt() != null) {
            throw new ConflictException("Нельзя создавать тикеты в закрытом проекте");
        }

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(projectId, user.getId())
                .orElseThrow(() -> new AccessDeniedException("Вы не являетесь участником этого проекта"));

        //if (member.getRole() != UserRole.Tester) {
        //    throw new AccessDeniedException("Только тестировщики могут создавать тикеты");
        //}

        Ticket ticket = new Ticket();
        ticket.setTitle(request.title());
        ticket.setDescription(request.description());
        ticket.setPriority(request.priority());
        ticket.setDeadline(request.deadline());
        ticket.setStatus(TicketStatus.Free);
        ticket.setProject(project);
        ticket.setAuthor(user);
        ticket.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));

        Ticket savedTicket = ticketRepository.save(ticket);

        return mapToResponse(savedTicket);
    }

    @Transactional(readOnly = true)
    public List<TicketResponse> getProjectTickets(UUID projectId, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        if (!projectMemberRepository.existsByProjectIdAndUserId(projectId, user.getId())) {
            throw new RuntimeException("У вас нет доступа к тикетам этого проекта");
        }

        List<Ticket> tickets = ticketRepository.findAllByProjectId(projectId);

        return tickets.stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public TicketResponse takeTicket(UUID ticketId, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Тикет не найден"));

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(ticket.getProject().getId(), user.getId())
                .orElseThrow(() -> new AccessDeniedException("Вы не участник проекта"));

        if (ticket.getProject().getClosedAt() != null) {
            throw new ConflictException("Нельзя взять в работу тикет закрытого проекта");
        }

        if (member.getRole() != UserRole.Developer) {
            throw new AccessDeniedException("Только разработчики могут брать тикеты в работу");
        }

        if (ticket.getAssignees().contains(user)) {
            throw new ConflictException("Вы уже работаете над этим тикетом");
        }

        if (ticket.getStatus() == TicketStatus.Free) {
            ticket.setStatus(TicketStatus.InProgress);
        }

        ticket.getAssignees().add(user);
        ticketRepository.save(ticket);

        notificationService.sendNotification(
                "Ваш тикет взял в работу разработчик: " + user.getName(),
                NotificationType.TicketAssigned,
                ticket,
                List.of(ticket.getAuthor())
        );

        return mapToResponse(ticket);
    }

    @Transactional
    public TicketResponse updateDeadline(UUID ticketId, OffsetDateTime newDeadline, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Тикет не найден"));

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(ticket.getProject().getId(), user.getId())
                .orElseThrow(() -> new AccessDeniedException("Вы не участник проекта"));

        if (member.getRole() != UserRole.Tester) {
            throw new AccessDeniedException("Только тестировщик может менять дедлайн напрямую. Разработчикам нужно создавать заявку.");
        }

        OffsetDateTime oldDeadline = ticket.getDeadline();

        ticket.setDeadline(newDeadline);
        ticketRepository.save(ticket);

        List<User> developersToNotify = new ArrayList<>(ticket.getAssignees());

        if (!developersToNotify.isEmpty()) {
            notificationService.sendNotification(
                    "Тестировщик " + user.getName() + " изменил дедлайн тикета '" + ticket.getTitle() + "'",
                    NotificationType.DeadlineApproved,
                    ticket,
                    developersToNotify
            );
        }

        return mapToResponse(ticket);
    }

    @Transactional
    public void closeTicket(UUID ticketId, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Тикет не найден"));

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(ticket.getProject().getId(), user.getId())
                .orElseThrow(() -> new AccessDeniedException("Вы не участник проекта"));

        if (member.getRole() != UserRole.Tester) {
            throw new AccessDeniedException("Только тестировщик может закрыть тикет");
        }

        if (ticket.getStatus() == TicketStatus.Closed) {
            throw new ConflictException("Тикет уже закрыт");
        }

        ticket.setStatus(TicketStatus.Closed);
        ticket.setClosedAt(OffsetDateTime.now(ZoneOffset.UTC));
        ticketRepository.save(ticket);

        List<User> developersToNotify = new ArrayList<>(ticket.getAssignees());

        if (!developersToNotify.isEmpty()) {
            notificationService.sendNotification(
                    "Тестировщик " + user.getName() + " закрыл тикет: '" + ticket.getTitle() + "'",
                    NotificationType.TicketClosed,
                    ticket,
                    developersToNotify
            );
        }
    }

    @Transactional
    public TicketResponse updateTicket(UUID ticketId, TicketUpdateRequest request, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Тикет не найден"));

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(ticket.getProject().getId(), user.getId())
                .orElseThrow(() -> new AccessDeniedException("Вы не участник проекта"));

        if (member.getRole() != UserRole.Tester) {
            throw new AccessDeniedException("Только тестировщик может редактировать тикет");
        }

        if (ticket.getStatus() == TicketStatus.Closed) {
            throw new ConflictException("Нельзя редактировать закрытый тикет");
        }

        ticket.setTitle(request.title());
        ticket.setDescription(request.description());
        ticket.setPriority(request.priority());

        ticketRepository.save(ticket);

        TicketPriority oldPriority = ticket.getPriority();

        if (oldPriority != request.priority() && !ticket.getAssignees().isEmpty()) {
            notificationService.sendNotification(
                    "Тестировщик " + user.getName() + " обновил тикет: '" + ticket.getTitle() + "'",
                    NotificationType.TicketPriorityUpdated,
                    ticket,
                    ticket.getAssignees()
            );
        }
        return mapToResponse(ticket);
    }

    @Transactional(readOnly = true)
    public TicketDetailsResponse getTicketDetails(UUID ticketId, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Тикет не найден"));

        if (!projectMemberRepository.existsByProjectIdAndUserId(ticket.getProject().getId(), user.getId())) {
            throw new AccessDeniedException("Вы не участник проекта");
        }

        List<FixResponse> fixes = fixRepository.findAllByTicketId(ticketId).stream()
                .map(f -> new FixResponse(f.getId(), f.getFullCommitHash(), f.getDescription(), f.getStatus(),
                        f.getCreatedAt(), f.getAuthor().getEmail()))
                .toList();

        List<CommentResponse> comments = commentRepository.findAllByTicketIdOrderByCreatedAtAsc(ticketId).stream()
                .map(c -> new CommentResponse(c.getId(), c.getText(), c.getCreatedAt(), c.getAuthor().getEmail()))
                .toList();

        List<String> assigneeEmails = ticket.getAssignees().stream()
                .map(User::getEmail)
                .toList();

        return new TicketDetailsResponse(
                ticket.getId(),
                ticket.getTitle(),
                ticket.getDescription(),
                ticket.getStatus(),
                ticket.getPriority(),
                ticket.getDeadline(),
                ticket.getCreatedAt(),
                ticket.getClosedAt(),
                ticket.getAuthor().getEmail(),
                assigneeEmails,
                fixes,
                comments
        );
    }

    private TicketResponse mapToResponse(Ticket ticket) {
        List<String> assigneeEmails = ticket.getAssignees().stream()
                .map(User::getEmail)
                .collect(Collectors.toList());

        return new TicketResponse(
                ticket.getId(),
                ticket.getTitle(),
                ticket.getDescription(),
                ticket.getStatus(),
                ticket.getPriority(),
                ticket.getDeadline(),
                ticket.getCreatedAt(),
                ticket.getAuthor().getEmail(),
                assigneeEmails
        );
    }
}