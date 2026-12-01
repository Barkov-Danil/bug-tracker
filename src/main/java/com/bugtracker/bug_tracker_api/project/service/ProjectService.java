package com.bugtracker.bug_tracker_api.project.service;

import com.bugtracker.bug_tracker_api.common.exception.ConflictException;
import com.bugtracker.bug_tracker_api.common.exception.ResourceNotFoundException;
import com.bugtracker.bug_tracker_api.project.domain.Project;
import com.bugtracker.bug_tracker_api.project.domain.ProjectMember;
import com.bugtracker.bug_tracker_api.project.domain.UserRole;
import com.bugtracker.bug_tracker_api.project.repository.ProjectMemberRepository;
import com.bugtracker.bug_tracker_api.project.repository.ProjectRepository;
import com.bugtracker.bug_tracker_api.project.web.dto.ProjectCreateRequest;
import com.bugtracker.bug_tracker_api.project.web.dto.ProjectResponse;
import com.bugtracker.bug_tracker_api.user.domain.User;
import com.bugtracker.bug_tracker_api.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;
    private final ProjectMemberRepository projectMemberRepository;

    public List<ProjectResponse> getUserProjectsByEmail(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        List<Project> projects = projectRepository.findAllByMembersUserEmail(email);

        return projects.stream()
                .map(p -> new ProjectResponse(
                        p.getId(),
                        p.getName(),
                        p.getDescription(),
                        p.getLinkToRepo(),
                        p.getCreatedAt()
                ))
                .collect(Collectors.toList());
    }

    public ProjectResponse createProject(ProjectCreateRequest request, String creatorEmail) {
        validateRepoLink(request.linkToRepo());

        if (projectRepository.existsByLinkToRepo(request.linkToRepo())) {
            throw new ConflictException("Проект с такой ссылкой на репозиторий уже существует");
        }

        User creator = userRepository.findByEmail(creatorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Project project = new Project();
        project.setName(request.name());
        project.setDescription(request.description());
        project.setLinkToRepo(request.linkToRepo());

        projectRepository.save(project);

        ProjectMember member = new ProjectMember();
        member.setProject(project);
        member.setUser(creator);
        member.setRole(UserRole.Developer);
        projectMemberRepository.save(member);

        return new ProjectResponse(project.getId(), project.getName(), project.getDescription(),
                project.getLinkToRepo(), project.getCreatedAt());
    }

    private void validateRepoLink(String url) {
        if (url == null || url.isBlank()) {
            throw new RuntimeException("Ссылка на репозиторий не может быть пустой");
        }

        try {
            URI uri = new URI(url);
            String host = uri.getHost();

            if (host == null || (!"http".equals(uri.getScheme()) && !"https".equals(uri.getScheme()))) {
                throw new RuntimeException("Некорректная ссылка. Используйте http или https");
            }

            boolean isKnownHost = host.equals("github.com")
                    || host.equals("gitlab.com")
                    || host.equals("bitbucket.org")
                    || host.equals("gitverse.ru")
                    || host.endsWith(".gitlab.com");

            if (!isKnownHost) {
                throw new RuntimeException("Ссылка должна вести на GitHub, GitLab, Bitbucket или Gitverse");
            }

            String path = uri.getPath();
            if (path == null || path.equals("/") || path.length() < 3) {
                throw new RuntimeException("Ссылка должна содержать путь к конкретному репозиторию");
            }

        } catch (URISyntaxException e) {
            throw new RuntimeException("Некорректный формат URL");
        }
    }
}