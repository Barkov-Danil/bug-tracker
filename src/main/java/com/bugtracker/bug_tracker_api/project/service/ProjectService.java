package com.bugtracker.bug_tracker_api.project.service;

import com.bugtracker.bug_tracker_api.common.exception.AccessDeniedException;
import com.bugtracker.bug_tracker_api.common.exception.ConflictException;
import com.bugtracker.bug_tracker_api.common.exception.ResourceNotFoundException;
import com.bugtracker.bug_tracker_api.notification.domain.NotificationType;
import com.bugtracker.bug_tracker_api.notification.service.NotificationService;
import com.bugtracker.bug_tracker_api.project.domain.Project;
import com.bugtracker.bug_tracker_api.project.domain.ProjectMember;
import com.bugtracker.bug_tracker_api.project.domain.UserRole;
import com.bugtracker.bug_tracker_api.project.repository.ProjectMemberRepository;
import com.bugtracker.bug_tracker_api.project.repository.ProjectRepository;
import com.bugtracker.bug_tracker_api.project.web.dto.InviteMemberRequest;
import com.bugtracker.bug_tracker_api.project.web.dto.ProjectCreateRequest;
import com.bugtracker.bug_tracker_api.project.web.dto.ProjectMemberResponse;
import com.bugtracker.bug_tracker_api.project.web.dto.ProjectResponse;
import com.bugtracker.bug_tracker_api.user.domain.User;
import com.bugtracker.bug_tracker_api.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URISyntaxException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProjectService {

    private final ProjectRepository projectRepository;
    private final UserRepository userRepository;
    private final ProjectMemberRepository projectMemberRepository;
    private final NotificationService notificationService;

    public List<ProjectResponse> getUserProjectsByEmail(String email) {
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        List<Project> projects = projectRepository.findAllByMembersUserEmail(email);

        return projects.stream()
                .map(p -> {
                    UserRole myRole = projectMemberRepository
                            .findByProjectIdAndUserId(p.getId(), user.getId())
                            .map(ProjectMember::getRole)
                            .orElse(null);

                    return new ProjectResponse(
                            p.getId(),
                            p.getName(),
                            p.getDescription(),
                            p.getLinkToRepo(),
                            p.getCreatedAt(),
                            p.getClosedAt(),
                            myRole
                    );
                })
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
        project.setAuthor(creator);

        projectRepository.save(project);

        ProjectMember member = new ProjectMember();
        member.setProject(project);
        member.setUser(creator);
        member.setRole(UserRole.Developer);
        projectMemberRepository.save(member);

        return new ProjectResponse(
                project.getId(),
                project.getName(),
                project.getDescription(),
                project.getLinkToRepo(),
                project.getCreatedAt(),
                project.getClosedAt(),
                member.getRole()
        );
    }

    @Transactional
    public void inviteMember(UUID projectId, InviteMemberRequest request, String inviterEmail) {
        User inviter = userRepository.findByEmail(inviterEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Приглашающий не найден"));

        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Проект не найден"));

        if (!project.getAuthor().getId().equals(inviter.getId())) {
            throw new AccessDeniedException("Только создатель проекта может приглашать участников");
        }

        User invitedUser = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь с таким email не найден в системе"));

        if (projectMemberRepository.existsByProjectIdAndUserId(projectId, invitedUser.getId())) {
            throw new ConflictException("Этот пользователь уже состоит в проекте");
        }

        ProjectMember newMember = new ProjectMember();
        newMember.setProject(project);
        newMember.setUser(invitedUser);
        newMember.setRole(request.role());
        newMember.setJoinedAt(OffsetDateTime.now(ZoneOffset.UTC));

        projectMemberRepository.save(newMember);

        notificationService.sendNotification(
                "Вас добавили в проект: " + project.getName(),
                NotificationType.ProjectInvite,
                null,
                List.of(invitedUser)
        );
    }

    @Transactional
    public void leaveProject(UUID projectId, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Проект не найден"));

        if (project.getAuthor().getId().equals(user.getId())) {
            throw new ConflictException("Создатель проекта не может выйти из него. Вы можете только удалить проект.");
        }

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(projectId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Вы не являетесь участником этого проекта"));

        projectMemberRepository.delete(member);
    }

    @Transactional
    public void removeMember(UUID projectId, UUID userIdToRemove, String authorEmail) {
        User author = userRepository.findByEmail(authorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Проект не найден"));

        if (!project.getAuthor().getId().equals(author.getId())) {
            throw new AccessDeniedException("Только создатель проекта может удалять участников");
        }

        if (author.getId().equals(userIdToRemove)) {
            throw new ConflictException("Вы не можете удалить самого себя из проекта");
        }

        ProjectMember member = projectMemberRepository.findByProjectIdAndUserId(projectId, userIdToRemove)
                .orElseThrow(() -> new ResourceNotFoundException("Этот пользователь не является участником проекта"));

        User removedUser = member.getUser();

        projectMemberRepository.delete(member);

        notificationService.sendNotification(
                "Вас удалили из проекта: " + project.getName(),
                NotificationType.RemovedFromProject,
                null,
                List.of(removedUser)
        );
    }

    @Transactional
    public void closeProject(UUID projectId, String authorEmail) {
        User author = userRepository.findByEmail(authorEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new ResourceNotFoundException("Проект не найден"));

        if (!project.getAuthor().getId().equals(author.getId())) {
            throw new AccessDeniedException("Только создатель проекта может его закрыть");
        }

        if (project.getClosedAt() != null) {
            throw new ConflictException("Проект уже закрыт");
        }

        project.setClosedAt(OffsetDateTime.now(ZoneOffset.UTC));
        projectRepository.save(project);

        List<User> membersToNotify = project.getMembers().stream()
                .map(ProjectMember::getUser)
                .filter(user -> !user.getId().equals(author.getId()))
                .collect(Collectors.toList());

        if (!membersToNotify.isEmpty()) {
            notificationService.sendNotification(
                    "Проект '" + project.getName() + "' был закрыт его создателем.",
                    NotificationType.ProjectClosed,
                    null,
                    membersToNotify
            );
        }
    }

    public List<ProjectMemberResponse> getProjectMembers(UUID projectId, String userEmail) {
        User user = userRepository.findByEmail(userEmail)
                .orElseThrow(() -> new ResourceNotFoundException("Пользователь не найден"));

        if (!projectMemberRepository.existsByProjectIdAndUserId(projectId, user.getId())) {
            throw new AccessDeniedException("Вы не участник проекта");
        }

        return projectMemberRepository.findAllByProjectId(projectId).stream()
                .map(m -> new ProjectMemberResponse(
                        m.getUser().getId(),
                        m.getUser().getEmail(),
                        m.getUser().getName(),
                        m.getUser().getSurname(),
                        m.getRole()
                ))
                .collect(Collectors.toList());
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