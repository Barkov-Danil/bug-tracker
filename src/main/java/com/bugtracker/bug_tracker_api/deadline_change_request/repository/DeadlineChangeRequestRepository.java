package com.bugtracker.bug_tracker_api.deadline_change_request.repository;

import com.bugtracker.bug_tracker_api.deadline_change_request.domain.DeadlineChangeRequest;
import com.bugtracker.bug_tracker_api.deadline_change_request.domain.DeadlineRequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface DeadlineChangeRequestRepository extends JpaRepository<DeadlineChangeRequest, UUID> {
    List<DeadlineChangeRequest> findAllByTicketProjectIdAndStatus(UUID projectId, DeadlineRequestStatus status);
}