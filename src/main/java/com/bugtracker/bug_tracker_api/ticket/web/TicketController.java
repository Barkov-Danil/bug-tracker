package com.bugtracker.bug_tracker_api.ticket.web;

import com.bugtracker.bug_tracker_api.notification.web.dto.TicketUpdateRequest;
import com.bugtracker.bug_tracker_api.ticket.service.TicketService;
import com.bugtracker.bug_tracker_api.ticket.web.dto.TicketCreateRequest;
import com.bugtracker.bug_tracker_api.ticket.web.dto.TicketDeadlineUpdateRequest;
import com.bugtracker.bug_tracker_api.ticket.web.dto.TicketResponse;
import com.bugtracker.bug_tracker_api.ticket.web.dto.TicketDetailsResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/tickets")
@RequiredArgsConstructor
public class TicketController {

    private final TicketService ticketService;

    @PostMapping("/projects/{projectId}")
    public TicketResponse createTicket(
            @PathVariable UUID projectId,
            @RequestBody TicketCreateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return ticketService.createTicket(projectId, request, jwt.getSubject());
    }

    @GetMapping("/projects/{projectId}")
    public List<TicketResponse> getProjectTickets(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal Jwt jwt) {
        return ticketService.getProjectTickets(projectId, jwt.getSubject());
    }

    @GetMapping("/{ticketId}")
    public TicketDetailsResponse getTicketDetails(
            @PathVariable UUID ticketId,
            @AuthenticationPrincipal Jwt jwt) {
        return ticketService.getTicketDetails(ticketId, jwt.getSubject());
    }

    @PatchMapping("/{ticketId}/take")
    public TicketResponse takeTicket(@PathVariable UUID ticketId, @AuthenticationPrincipal Jwt jwt) {
        return ticketService.takeTicket(ticketId, jwt.getSubject());
    }

    @PatchMapping("/{ticketId}/deadline")
    public TicketResponse updateDeadline(
            @PathVariable UUID ticketId,
            @Valid @RequestBody TicketDeadlineUpdateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return ticketService.updateDeadline(ticketId, request.deadline(), jwt.getSubject());
    }

    @PatchMapping("/{ticketId}/close")
    public ResponseEntity<String> closeTicket(
            @PathVariable UUID ticketId,
            @AuthenticationPrincipal Jwt jwt) {
        ticketService.closeTicket(ticketId, jwt.getSubject());
        return ResponseEntity.ok("Тикет закрыт");
    }

    @PatchMapping("/{ticketId}")
    public TicketResponse updateTicket(
            @PathVariable UUID ticketId,
            @Valid @RequestBody TicketUpdateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return ticketService.updateTicket(ticketId, request, jwt.getSubject());
    }
}