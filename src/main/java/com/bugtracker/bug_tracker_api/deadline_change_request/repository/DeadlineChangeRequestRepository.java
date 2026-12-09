package com.bugtracker.bug_tracker_api.deadline_change_request.repository;

import com.bugtracker.bug_tracker_api.deadline_change_request.domain.DeadlineChangeRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface DeadlineChangeRequestRepository extends JpaRepository<DeadlineChangeRequest, UUID> {
}