package com.bugtracker.bug_tracker_api.fix.web;

import com.bugtracker.bug_tracker_api.fix.service.FixService;
import com.bugtracker.bug_tracker_api.fix.web.dto.FixCreateRequest;
import com.bugtracker.bug_tracker_api.fix.web.dto.FixResponse;
import com.bugtracker.bug_tracker_api.fix.web.dto.FixStatusUpdateRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/tickets/{ticketId}/fixes")
@RequiredArgsConstructor
public class FixController {

    private final FixService fixService;

    @PostMapping
    public FixResponse createFix(
            @PathVariable UUID ticketId,
            @Valid @RequestBody FixCreateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        return fixService.createFix(ticketId, request, jwt.getSubject());
    }

    @PatchMapping("/{fixId}/status")
    public ResponseEntity<String> updateFixStatus(
            @PathVariable UUID fixId,
            @Valid @RequestBody FixStatusUpdateRequest request,
            @AuthenticationPrincipal Jwt jwt) {
        fixService.updateFixStatus(fixId, request, jwt.getSubject());
        return ResponseEntity.ok("Статус фикса обновлен");
    }
}
