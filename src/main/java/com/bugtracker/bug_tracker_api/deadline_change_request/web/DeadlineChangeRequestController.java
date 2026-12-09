package com.bugtracker.bug_tracker_api.deadline_change_request.web;

import com.bugtracker.bug_tracker_api.deadline_change_request.service.DeadlineChangeRequestService;
import com.bugtracker.bug_tracker_api.deadline_change_request.web.dto.DeadlineRequestCreate;
import com.bugtracker.bug_tracker_api.deadline_change_request.web.dto.DeadlineRequestResponse;
import com.bugtracker.bug_tracker_api.deadline_change_request.web.dto.DeadlineRequestReview;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class DeadlineChangeRequestController {

    private final DeadlineChangeRequestService requestService;

    @PostMapping("/api/tickets/{ticketId}/deadline-requests")
    public DeadlineRequestResponse createRequest(
            @PathVariable UUID ticketId,
            @Valid @RequestBody DeadlineRequestCreate request,
            @AuthenticationPrincipal Jwt jwt) {
        return requestService.createRequest(ticketId, request, jwt.getSubject());
    }

    @PatchMapping("/api/deadline-requests/{requestId}/review")
    public ResponseEntity<String> reviewRequest(
            @PathVariable UUID requestId,
            @Valid @RequestBody DeadlineRequestReview reviewRequest,
            @AuthenticationPrincipal Jwt jwt) {
        requestService.reviewRequest(requestId, reviewRequest, jwt.getSubject());
        return ResponseEntity.ok("Заявка рассмотрена");
    }

    @GetMapping("/api/projects/{projectId}/deadline-requests/pending")
    public List<DeadlineRequestResponse> getPendingRequests(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal Jwt jwt) {
        return requestService.getPendingRequests(projectId, jwt.getSubject());
    }
}