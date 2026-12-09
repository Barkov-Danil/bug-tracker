package com.bugtracker.bug_tracker_api.comment.service;

import com.bugtracker.bug_tracker_api.comment.domain.Comment;
import com.bugtracker.bug_tracker_api.comment.repository.CommentRepository;
import com.bugtracker.bug_tracker_api.comment.web.dto.CommentCreateRequest;
import com.bugtracker.bug_tracker_api.comment.web.dto.CommentResponse;
import com.bugtracker.bug_tracker_api.common.exception.AccessDeniedException;
import com.bugtracker.bug_tracker_api.common.exception.ConflictException;
import com.bugtracker.bug_tracker_api.common.exception.ResourceNotFoundException;
import com.bugtracker.bug_tracker_api.notification.domain.NotificationType;
import com.bugtracker.bug_tracker_api.notification.service.NotificationService;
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
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CommentService {

    private final CommentRepository commentRepository;
    private final TicketRepository ticketRepository;
    private final UserRepository userRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final NotificationService notificationService;

    @Transactional
    public CommentResponse createComment(UUID ticketId, CommentCreateRequest request, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Тикет не найден"));

        if (!projectMemberRepository.existsByProjectIdAndUserId(ticket.getProject().getId(), user.getId())) {
            throw new AccessDeniedException("Вы не участник проекта");
        }

        if (ticket.getProject().getClosedAt() != null) {
            throw new ConflictException("Нельзя писать комментарии в закрытом проекте");
        }

        Comment comment = new Comment();
        comment.setText(request.text());
        comment.setTicket(ticket);
        comment.setAuthor(user);
        comment.setCreatedAt(OffsetDateTime.now(ZoneOffset.UTC));

        Comment savedComment = commentRepository.save(comment);

        List<User> recipients = new ArrayList<>();

        if (!ticket.getAuthor().getId().equals(user.getId())) {
            recipients.add(ticket.getAuthor());
        }

        for (User assignee : ticket.getAssignees()) {
            if (!assignee.getId().equals(user.getId())) {
                recipients.add(assignee);
            }
        }

        if (!recipients.isEmpty()) {
            String preview = request.text().length() > 30
                    ? request.text().substring(0, 30) + "..."
                    : request.text();

            notificationService.sendNotification(
                    user.getName() + " оставил комментарий к тикету '" + ticket.getTitle() + "': " + preview,
                    NotificationType.NewComment,
                    ticket,
                    recipients
            );
        }

        return new CommentResponse(
                savedComment.getId(),
                savedComment.getText(),
                savedComment.getCreatedAt(),
                savedComment.getAuthor().getEmail()
        );
    }

    @Transactional(readOnly = true)
    public List<CommentResponse> getTicketComments(UUID ticketId, String userEmail) {
        Ticket ticket = ticketRepository.findById(ticketId)
                .orElseThrow(() -> new ResourceNotFoundException("Тикет не найден"));

        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));
        if (!projectMemberRepository.existsByProjectIdAndUserId(ticket.getProject().getId(), user.getId())) {
            throw new AccessDeniedException("Вы не участник проекта");
        }

        return commentRepository.findAllByTicketIdOrderByCreatedAtAsc(ticketId).stream()
                .map(c -> new CommentResponse(
                        c.getId(),
                        c.getText(),
                        c.getCreatedAt(),
                        c.getAuthor().getEmail()
                ))
                .collect(Collectors.toList());
    }
}