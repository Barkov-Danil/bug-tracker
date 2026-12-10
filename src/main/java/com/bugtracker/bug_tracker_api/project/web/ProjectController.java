package com.bugtracker.bug_tracker_api.project.web;

import com.bugtracker.bug_tracker_api.project.service.ProjectService;
import com.bugtracker.bug_tracker_api.project.web.dto.InviteMemberRequest;
import com.bugtracker.bug_tracker_api.project.web.dto.ProjectCreateRequest;
import com.bugtracker.bug_tracker_api.project.web.dto.ProjectMemberResponse;
import com.bugtracker.bug_tracker_api.project.web.dto.ProjectResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/projects")
@RequiredArgsConstructor
public class ProjectController {

    private final ProjectService projectService;

    @GetMapping
    public List<ProjectResponse> getUserProjects(@AuthenticationPrincipal Jwt jwt) {
        String userEmail = jwt.getSubject();
        return projectService.getUserProjectsByEmail(userEmail);
    }

    @PostMapping
    public ProjectResponse createProject(@Valid @RequestBody ProjectCreateRequest request,
                                         @AuthenticationPrincipal Jwt jwt) {
        String email = jwt.getSubject();
        return projectService.createProject(request, email);
    }

    @PostMapping("/{projectId}/members")
    public ResponseEntity<String> inviteMember(
            @PathVariable UUID projectId,
            @Valid @RequestBody InviteMemberRequest request,
            @AuthenticationPrincipal Jwt jwt) {

        projectService.inviteMember(projectId, request, jwt.getSubject());
        return ResponseEntity.ok("Участник успешно добавлен в проект");
    }

    @GetMapping("/{projectId}/members")
    public List<ProjectMemberResponse> getProjectMembers(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal Jwt jwt) {
        return projectService.getProjectMembers(projectId, jwt.getSubject());
    }

    @DeleteMapping("/{projectId}/members/me")
    public ResponseEntity<String> leaveProject(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal Jwt jwt) {

        projectService.leaveProject(projectId, jwt.getSubject());
        return ResponseEntity.ok("Вы успешно вышли из проекта");
    }

    @DeleteMapping("/{projectId}/members/{userId}")
    public ResponseEntity<String> removeMember(
            @PathVariable UUID projectId,
            @PathVariable UUID userId,
            @AuthenticationPrincipal Jwt jwt) {

        projectService.removeMember(projectId, userId, jwt.getSubject());
        return ResponseEntity.ok("Участник успешно удален из проекта");
    }

    @PatchMapping("/{projectId}/close")
    public ResponseEntity<String> closeProject(
            @PathVariable UUID projectId,
            @AuthenticationPrincipal Jwt jwt) {

        projectService.closeProject(projectId, jwt.getSubject());
        return ResponseEntity.ok("Проект успешно закрыт");
    }
}