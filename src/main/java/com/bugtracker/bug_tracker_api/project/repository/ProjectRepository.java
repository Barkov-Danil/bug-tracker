package com.bugtracker.bug_tracker_api.project.repository;

import com.bugtracker.bug_tracker_api.project.domain.Project;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface ProjectRepository extends JpaRepository<Project, UUID> {
    List<Project> findAllByMembersUserEmail(String email);
    boolean existsByLinkToRepo(String linkToRepo);
}