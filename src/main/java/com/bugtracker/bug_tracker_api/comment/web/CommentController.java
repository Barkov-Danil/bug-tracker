package com.bugtracker.bug_tracker_api.comment.web;

import com.bugtracker.bug_tracker_api.comment.service.CommentService;
import com.bugtracker.bug_tracker_api.comment.web.dto.CommentCreateRequest;
import com.bugtracker.bug_tracker_api.comment.web.dto.CommentResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/tickets/{ticketId}/comments")
@RequiredArgsConstructor
public class CommentController {

    private final CommentService commentService;

    @PostMapping
    public CommentResponse createComment(
            @PathVariable UUID ticketId,
            @Valid @RequestBody CommentCreateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return commentService.createComment(ticketId, request, jwt.getSubject());
    }

    @GetMapping
    public List<CommentResponse> getTicketComments(
            @PathVariable UUID ticketId,
            @AuthenticationPrincipal Jwt jwt) {
        return commentService.getTicketComments(ticketId, jwt.getSubject());
    }
}