package com.bugtracker.bug_tracker_api.project.web;

import com.bugtracker.bug_tracker_api.project.service.ProjectService;
import com.bugtracker.bug_tracker_api.project.web.dto.ProjectCreateRequest;
import com.bugtracker.bug_tracker_api.project.web.dto.ProjectResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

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
}